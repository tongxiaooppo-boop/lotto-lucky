// 電腦打開＝畫面中間一個手機框（照 D:/ok/eticket/src/desk.ts）。框裡用 iframe 載入同一網址加 ?app=1；手機完全不變。
// 在 <head> 用一般 script 載入（不是 module），才不會先閃一下寬版畫面。套框時 <html> 有 desk 這個 class，app.js 看到就不啟動。
// 同網域的 iframe 共用 localStorage，電腦上原本存的本機資料與配方不受影響。
(() => {
  const root = document.documentElement, q = new URLSearchParams(location.search);
  if (window.top !== window) { root.classList.add("in-desk"); return; }   // 框裡不顯示捲軸，滾輪照樣能捲
  if (q.has("app") || !matchMedia("(pointer: fine)").matches || innerWidth < 700) return;
  root.classList.add("desk");
  q.set("app", "1");
  addEventListener("DOMContentLoaded", () => {
    const frame = document.createElement("iframe"), wrap = document.createElement("div");
    frame.className = "desk-phone";
    frame.title = document.title;
    frame.allow = "clipboard-write";
    frame.src = `${location.pathname}?${q}${location.hash}`;
    wrap.className = "desk-wrap";
    wrap.append(frame);
    document.body.replaceChildren(wrap);
  });
})();
