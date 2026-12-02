# taiwan-feed(Cloudflare Worker 實驗版)

目的:確認 Cloudflare 的出口能不能連上台灣彩券官網(GitHub Actions 會回 403)。

## 步驟
1. `npm i -g wrangler && wrangler login`
2. `cd taiwan-feed && wrangler deploy`
3. 打開部署後的網址,看回傳 JSON:
   - `games` 三個都是 `200` → 可行,再做正式版(抓資料、存 KV、提供 JSON)
   - `403` → 這條路不通,改用台灣 IP 的自架 runner
4. 想看 cron 觸發時的結果:`wrangler tail`,並在 wrangler.toml 加 `[triggers] crons = ["*/5 * * * *"]`
