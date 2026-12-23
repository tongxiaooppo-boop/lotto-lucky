// 統計/選號共用的小元件。
import { h } from "./dom.js";

export const fmt = n => String(n).padStart(2, "0");
export const pct = (x, d = 1) => (x * 100).toFixed(d) + "%";
// 球的顏色依十位數(data-d),見 css 的 --b0~--b4
export const ball = (n, cls = "", props = {}) => h("span", { ...props, class: "ball " + cls, "data-d": Math.floor(n / 10) }, fmt(n));

export function bar(ratio, max = 1) {
  return h("span", { class: "bar" }, h("i", { style: `width:${Math.max(0, Math.min(100, (ratio / max) * 100)).toFixed(1)}%` }));
}

// 表頭太長要折行時,只在詞與詞之間折(樣式是 keep-all,靠零寬空格斷開)
export const brk = t => t.replace(/目前|平均|歷史|隨機|實際|重複/g, "$&\u200b");

// 可點欄位標題排序的表格。cols: {key, label, fmt?, bar?}
export function sortableTable(cols, rows, sortKey, desc = true) {
  const wrap = h("div", { class: "table-wrap" });
  const state = { key: sortKey, desc };
  const draw = () => {
    const sorted = [...rows].sort((a, b) => {
      const x = a[state.key] ?? -Infinity, y = b[state.key] ?? -Infinity;
      return (state.desc ? y - x : x - y) || a.number - b.number;
    });
    wrap.replaceChildren(h("table", { class: "tbl sortable" },
      h("thead", {}, h("tr", {}, cols.map(c => h("th", { "aria-sort": state.key === c.key ? (state.desc ? "descending" : "ascending") : null }, h("button", { onclick: () => { state.desc = state.key === c.key ? !state.desc : true; state.key = c.key; draw(); wrap.querySelectorAll("th button")[cols.indexOf(c)].focus({ preventScroll: true }); } },
        brk(c.label), h("i", { "aria-hidden": "true" }, state.key === c.key ? (state.desc ? "▼" : "▲") : "")))))),
      h("tbody", {}, sorted.map(r => h("tr", {}, cols.map(c => h("td", {}, c.render ? c.render(r) : c.fmt ? c.fmt(r[c.key]) : r[c.key] ?? "-")))))));
  };
  draw();
  return wrap;
}

// 名稱與數值左右對齊的小清單。pairs: [[名稱, 數值], …]
export const facts = pairs => h("dl", { class: "facts" }, pairs.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
