// 實驗用:從 Cloudflare 連台灣彩券官網,看會回 200 還是 403,並回報跑在哪個機房。
// 請求方式與 lotto-lucky 的 js/data/official.js 完全相同(一般 fetch,不偽裝 header)。
const BASE = "https://api.taiwanlottery.com/TLCAPIWeB/Lottery";
const PATHS = { "今彩539": "Daily539Result", "大樂透": "Lotto649Result", "威力彩": "SuperLotto638Result" };

async function probe(request) {
  const month = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 7);
  const result = { colo: request?.cf?.colo ?? "(cron:未知)", country: request?.cf?.country ?? null, month, games: {} };
  for (const [name, p] of Object.entries(PATHS)) {
    try {
      const res = await fetch(`${BASE}/${p}?period&month=${month}&endMonth=${month}&pageNum=1&pageSize=1`);
      result.games[name] = res.status;
    } catch (e) { result.games[name] = `error: ${e.message}`; }
  }
  return result;
}

export default {
  async fetch(request) {
    return Response.json(await probe(request), { headers: { "cache-control": "no-store" } });
  },
  // 之後正式版會在這裡抓資料並寫入 KV;現在只把結果印到 log,方便看 cron 觸發時的情況
  async scheduled(_event, _env, ctx) {
    ctx.waitUntil(probe(null).then(r => console.log(JSON.stringify(r))));
  },
};
