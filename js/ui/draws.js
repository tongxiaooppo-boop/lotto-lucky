// 「開獎」分頁:近 N 期列表、更新按鈕、本機資料匯出入。
import { h, toast, download } from "./dom.js";
import { getDraws, addToLocal, exportLocal, clearLocal, loadLocal, loadUpdatedAt, removeLocal, hasBackup, restoreBackup } from "../data/store.js";
import { checkContinuity } from "../engine/draws.js";
import { fetchLatest } from "../data/official.js";

const COUNTS = [5, 10, 20, 50];
const MAX_RANGE = 500;
const fmt = n => String(n).padStart(2, "0");
const money = n => (n == null ? "-" : Number(n).toLocaleString("en-US"));

export async function renderDraws(root, game, ui) {
  const { draws, localPeriods } = await getDraws(game);
  const updatedAt = await loadUpdatedAt(game);
  const state = (ui.drawsState ??= { n: 10, extra: false, from: "", to: "" });
  const body = h("div", { class: "view" });
  root.replaceChildren(body);
  const refresh = () => renderDraws(root, game, ui);

  // ---- 近 N 期 ----
  const list = h("div");
  const rangeInfo = h("span", { class: "hint" });
  const drawList = () => {
    const idx = new Map(draws.map((d, i) => [d.period, i]));
    const ranged = state.from || state.to;
    const shown = ranged ? draws.filter(d => (!state.from || d.date >= state.from) && (!state.to || d.date <= state.to)) : draws;
    const rows = shown.slice(-(ranged ? MAX_RANGE : state.n)).reverse();
    rangeInfo.textContent = ranged ? `區間內 ${shown.length} 期` + (shown.length > MAX_RANGE ? `,僅顯示最近 ${MAX_RANGE} 期` : "") : "";
    list.replaceChildren(...rows.map(d => {
      const prev = draws[idx.get(d.period) - 1];
      const rep = new Set(prev ? prev.numbers : []);
      const balls = d.numbers.map(n => h("span", { class: "ball" + (rep.has(n) ? " rep" : "") }, fmt(n)));
      if (game.extra) balls.push(h("span", { class: "plus" }, "+"), h("span", { class: "ball sp", title: game.extra.label }, fmt(d.special)));
      return h("div", { class: "draw" },
        h("div", { class: "meta" }, h("b", {}, d.period), localPeriods.has(d.period) && h("span", { class: "tag" }, "本機"), h("div", {}, d.date),
          localPeriods.has(d.period) && h("button", { class: "btn sm pink", style: "margin-top:4px;padding:2px 10px", title: "刪除這一期本機資料(例如期別打錯)",
            onclick: () => { if (confirm(`刪除本機資料 ${d.period}(${d.date})?`)) { if (removeLocal(game, d.period)) { toast(`已刪除 ${d.period}`); refresh(); } else toast("瀏覽器儲存失敗", true); } } }, "刪除")),
        h("div", { class: "balls" }, balls),
        state.extra && h("div", { class: "extra" }, `銷售額 ${money(d.sales)}　總獎金 ${money(d.prize)}`));
    }));
  };
  const chips = h("div");
  const setN = n => { state.n = n; state.from = state.to = ""; drawChips(); drawList(); };
  const setRange = (k, v) => { state[k] = v; drawChips(); drawList(); };
  const drawChips = () => {
    const ranged = Boolean(state.from || state.to);
    chips.replaceChildren(
      h("div", { class: "row counts" },
        COUNTS.map(n => h("button", { class: "chip" + (state.n === n && !ranged ? " on" : ""), onclick: () => setN(n) }, `${n} 期`)),
        h("input", { class: "input num", type: "number", min: 1, max: 500, placeholder: "自訂", "aria-label": "自訂期數", value: ranged || COUNTS.includes(state.n) ? "" : state.n, onchange: e => { const v = Math.max(1, Math.min(500, Math.trunc(+e.target.value))); if (v) setN(v); } })),
      h("div", { class: "row", style: "margin-top:8px" },
        h("button", { class: "chip" + (ranged ? " on" : ""), "aria-expanded": String(Boolean(state.dates)), onclick: () => { state.dates = !state.dates; drawChips(); } }, `選日期 ${state.dates ? "▲" : "▼"}`),
        h("button", { class: "chip mint" + (state.extra ? " on" : ""), onclick: () => { state.extra = !state.extra; drawChips(); drawList(); } }, "顯示銷售額/獎金")),
      state.dates ? h("div", { class: "row dates" },
        h("input", { class: "input", type: "date", value: state.from, "aria-label": "起日", onchange: e => setRange("from", e.target.value) }),
        h("span", {}, "~"),
        h("input", { class: "input", type: "date", value: state.to, "aria-label": "迄日", onchange: e => setRange("to", e.target.value) })) : "",
      rangeInfo);
  };
  drawChips(); drawList();
  const last = draws.at(-1);
  const top = h("div");   // 台灣遊戲的「更新到最新」提示放最上面,下面 sync 建好後再填入
  body.append(
    top,
    h("div", { class: "label" }, `${game.name} 近期開獎`),
    h("div", { class: "card" }, chips,
      h("div", { class: "hint" }, `共 ${draws.length} 期,最新:${last.period}(${last.date})。` + (updatedAt ? `網站資料更新於 ${updatedAt}(台灣時間)。` : "") + `綠色號碼 = 與上一期重複` + (game.extra ? `;粉紅 = ${game.extra.label}。` : "。")),
      h("div", { style: "margin-top:12px" }, list)));

  // ---- 更新資料 ----
  const report = h("div");
  const topReport = h("div");   // 最上方「更新」按鈕自己的結果顯示處
  const showReport = (r, title, target = report) => {
    target.replaceChildren(h("div", { class: "report" },
      h("div", { class: "ok" }, `${title}:新增 ${r.added.length} 期,略過 ${r.skipped.length} 期(重複),失敗 ${r.failed.length} 筆`),
      ...r.failed.slice(0, 20).map(f => h("div", { class: "bad" }, `${f.period}:${f.reason}`)),
      r.failed.length > 20 && h("div", { class: "hint" }, `…另有 ${r.failed.length - 20} 筆`)));
    if (r.added.length) { toast(`新增 ${r.added.length} 期`); setTimeout(refresh, 1200); }
  };

  const syncBtn = h("button", { class: "btn yellow", onclick: async () => {
    syncBtn.disabled = true; syncBtn.textContent = "更新中…";
    try {
      const r = await fetchLatest(game, draws);
      const res = await addToLocal(game, r.draws);
      res.failed.push(...r.failed, ...r.conflicts.map(c => ({ period: c.period, reason: "官網資料與本地不同,已保留本地(請人工確認)" })));
      showReport(res, "官網更新", topReport);
      if (!res.added.length && !res.failed.length) toast("已是最新");
    } catch (err) { toast(`官網更新失敗:${err.message}`, true); }
    syncBtn.disabled = false; syncBtn.textContent = "從官網更新";
  } }, "從官網更新");
  const sync = game.source === "ca"
    ? h("div", { class: "card" }, h("h3", {}, "自動更新"),
      h("div", { class: "hint" }, "加州539 由 GitHub Actions 每天向加州彩券官網的開獎介面抓取後更新網站資料(官網擋台灣 IP,網頁本身無法直接抓)。"))
    : null;
  if (!sync) {
    top.append(
      h("div", { class: "card", style: "border-width:3px;margin-bottom:14px" }, h("h3", {}, "📢 想看最新開獎?按這裡更新"),
        h("div", { class: "row" }, syncBtn),
        h("details", { class: "hint", style: "font-size:13px" },
          h("summary", { style: "cursor:pointer" }, `網站最新:${last.date}(點開看說明)`),
          h("div", { style: "margin-top:6px" }, "網站資料由系統定期更新,可能比官網晚幾天。按下按鈕會直接向台灣彩券官網抓取缺少的期數,只存在你這支手機/瀏覽器(標示「本機」),不會影響別人。需要在台灣的網路下使用;失敗請稍後再試。"))),
      topReport);
  }

  const jsonIn = h("input", { type: "file", accept: ".json,application/json", style: "display:none", onchange: async e => {
    try {
      const obj = JSON.parse(await e.target.files[0].text());
      if (obj.game !== game.name || !Array.isArray(obj.draws)) throw new Error(`不是 ${game.name} 的備份檔`);
      showReport(await addToLocal(game, obj.draws), "還原備份");
    } catch (err) { toast(err.message, true); }
    e.target.value = "";
  } });
  const nLocal = loadLocal(game).length;
  const io = h("div", { class: "card" },
    h("h3", {}, "匯入 / 備份"),
    h("div", { class: "row" },
      h("button", { class: "btn", onclick: () => jsonIn.click() }, "還原本機備份"),
      h("button", { class: "btn", onclick: () => (nLocal ? download(`${game.name}-本機資料.json`, exportLocal(game)) : toast("目前沒有本機資料", true)) }, `匯出本機資料(${nLocal})`),
      nLocal > 0 && h("button", { class: "btn pink sm", onclick: () => { if (confirm("清除這個遊戲的本機資料?(清錯了可以按「復原上一次變更」救回)")) { clearLocal(game); refresh(); } } }, "清除本機資料"),
      hasBackup(game) && h("button", { class: "btn sm", title: "把本機資料換回上一次新增/刪除/清除之前的樣子;再按一次可換回來",
        onclick: () => { if (confirm("把本機資料復原到上一次變更之前?")) { if (restoreBackup(game)) { toast("已復原"); refresh(); } else toast("復原失敗", true); } } }, "復原上一次變更")),
    jsonIn,
    h("div", { class: "hint" }, "本機資料只存在這個瀏覽器,清除瀏覽器資料會一併消失,想保留可匯出備份。若有打錯的期別,可在上方列表按該期的「刪除」;網站之後收錄同一期時,本機那筆會自動移除(以網站資料為準)。"));

  const gaps = game.periodPattern ? [] : checkContinuity(draws);   // 加州539 以日期當期別,沒有連號可查
  const health = h("div", { class: "card white" }, h("h3", {}, "資料完整性"),
    game.periodPattern ? h("div", { class: "hint" }, "加州539 以開獎日期當期別,不做期別連號檢查;每天開獎,日期是否有缺漏可看「開獎」列表。")
    : gaps.length
      ? h("div", { class: "bad" }, `期別不連號,可能缺漏:${gaps.slice(0, 10).join("、")}${gaps.length > 10 ? ` …共 ${gaps.length} 處` : ""}`)
      : h("div", {}, "期別連號,無缺漏。"));

  body.append(h("div", { class: "label mint" }, "更新資料"), ...(sync ? [sync] : []), io, report, health);
}
