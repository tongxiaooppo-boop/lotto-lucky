// 標題列右邊的「從官網更新」:每個分頁都按得到。加州539 官網擋台灣 IP,不提供(按鈕隱藏但保留位置,版面不跳動)。
import { h, toast } from "./dom.js";
import { getDraws, addToLocal } from "../data/store.js";
import { fetchLatest } from "../data/official.js";

// onDone(game, added):更新結束後呼叫,由 app.js 決定要不要重畫。有失敗的筆數時,明細放在 ui.syncReport,由「開獎」分頁顯示。
export function createSyncButton(ui, onDone) {
  const btn = h("button", { class: "btn yellow", onclick: async () => {
    const game = ui.game;   // 更新途中可能切換遊戲,全程用按下當時的遊戲
    btn.disabled = true; btn.textContent = "更新中…";
    try {
      const { draws } = await getDraws(game);
      const r = await fetchLatest(game, draws);
      const res = await addToLocal(game, r.draws);
      res.failed.push(...r.failed, ...r.conflicts.map(c => ({ period: c.period, reason: "官網資料與本地不同,已保留本地(請人工確認)" })));
      if (res.failed.length) { ui.syncReport = { game: game.name, res }; toast(`${game.name}:新增 ${res.added.length} 期,失敗 ${res.failed.length} 筆(明細在「開獎」)`, true); }
      else toast(res.added.length ? `${game.name}:新增 ${res.added.length} 期` : `${game.name}:已是最新`);
      onDone(game, res);
    } catch (err) { toast(`官網更新失敗:${err.message}`, true); }
    btn.disabled = false; btn.textContent = "從官網更新";
  } }, "從官網更新");
  return btn;
}
