# 樂透工具 · 交接說明

> 更新:2026-12-23(手機框與開獎頁改版,見 §8.7)；2026-11-27(Actions 狀態確認,見 §8 末)；2026-10-14(全系統審核後修正 14 項,見 §6.5)　讀完這份就能接手,不需要看對話紀錄。最新 commit 用 `git log -1` 看。

## 1. 現況
- **線上網站**:https://tongxiaooppo-boop.github.io/lotto-lucky/
- **repo**:https://github.com/tongxiaooppo-boop/lotto-lucky(public,MIT)
- **本機**:`D:\ok\lotto`。雙擊 `start.bat` 或 `python -m http.server 8000`,開 http://localhost:8000(不能直接雙擊 `index.html`,瀏覽器會擋 `fetch`)。
- **PRD(`docs/PRD.md`)M0~M5 全部完成**,細節見 §6 的未完成清單。
- 純前端,原生 JS ES 模組,**無 build**。部署 = GitHub Pages(`pages.yml` 只發布 `index.html css js data`)。

## 2. 功能(四個遊戲都有:今彩539、大樂透、威力彩、加州539)
| 分頁 | 內容 |
|---|---|
| 開獎 | 近 N 期或日期區間(重號加外圈、可顯示銷售額)、**從官網更新**、手動輸入、匯入官方 CSV、本機資料匯出/還原/清除、**單期刪除(本機)**、**復原上一次變更**、期別連號檢查。網站收錄同一期後,本機那筆自動移除 |
| 統計 | 範圍(全部/最近 N 期/日期區間;預設 539=300、大樂透/威力彩=100)。區塊:次數、連莊、遺漏、近期、重號、和值、奇偶大小、檢定(卡方)、冷熱(含 z-score)、隔期、鄰連號、區段、尾數、跨度、配對、重現、星期月份、銷售、拖牌、型態。大樂透「特別號」/威力彩「第二區」可切換,其中 13 個區塊適用 |
| 選號 | 配方來源含「尾號?」(指定尾數)與「加州539(最新一期)」(加州539 分頁顯示為「今彩539(最新一期)」)、固定號碼、增加號碼(包牌 +1/+2;539 類另可自訂 +3~+10)、特別號/第二區選法與個數、**回測組合按鈕**、配方編輯器、10 種一鍵策略、多組不重複、條件過濾、多注覆蓋、儲存/匯出/匯入配方 |
| 回測 | 單一策略、全策略比較、特別號/第二區來源比較;Web Worker 背景執行 |
| 說明 | 定位聲明、資料出處、各統計白話解釋 |

## 3. 專案結構
```
index.html, css/style.css           開獎球風格(見 §8.8)
js/core/games.js                    四個遊戲的規格(加州539 多了 currency/periodPattern/source)(號碼數、範圍、特別號、每注金額、預設期數)
js/core/presets.js                  回測組合按鈕(由 tools/preset_search.mjs 產生,勿手改)
js/core/strategy_rank.js            一鍵策略回測排名(由 tools/strategy_rank.mjs 產生,勿手改;選號頁依此排序)
js/core/presets_extra.js            特別號/第二區回測組合(由 tools/preset_search_extra.mjs 產生,勿手改)
js/data/store.js                    讀 data/*.json + localStorage(本機資料、備份)
js/data/ca539.js                    加州539 解析(官網 JSON、lottery.net、9800)與交叉比對
js/data/official.js                 台灣官網 JSON 介面抓取(瀏覽器與 Node 共用)+ 重試/退避
js/data/recipes.js                  儲存的配方(localStorage)
js/engine/draws.js                  驗證、CSV 解析、合併、連號檢查
js/engine/stats/index.js, more.js   所有統計(純函式)
js/engine/recipes/index.js          配方、均衡型、純隨機、包牌展開、特別號/第二區選號
js/engine/recipes/strategies.js     其餘一鍵策略、多注覆蓋、條件過濾、多組產生
js/engine/backtest/                 回測(index.js 引擎、job.js 入口、worker.js)
js/desk.js                          電腦打開時的手機框(一般 script,在 <head> 載入)
js/ui/sync.js                       標題列右邊的「從官網更新」按鈕
js/ui/                              各分頁(app/draws/stats/stats_more/pick/backtest/help/widgets/dom)
tools/                              build_json.py、fetch_latest.mjs、fetch_ca539.mjs、check_data.mjs、preset_search.mjs、test_*.mjs
history/                            原始 CSV(依年份)+ api/(官網介面抓取)
data/                               今彩539.json、大樂透.json、威力彩.json、加州539.json(build_json.py 產生)
.github/workflows/                  check.yml、pages.yml、update-data.yml
book/                               外部 5 個 repo 與分析(已 .gitignore,不會上傳)
```

## 4. 資料管線
- **官方 CSV**(台灣彩券官網「歷史開獎號碼下載」)約**每月才更新一次**,放進 `history/`。
- **官網 JSON 介面**(官網網頁背後使用,允許跨網域):`api.taiwanlottery.com/TLCAPIWeB/Lottery/{Daily539Result|Lotto649Result|SuperLotto638Result}`,含號碼、銷售額、總獎金。**未公開文件**,格式可能改版;使用條款未確認。
- 抓到的資料寫入 `history/api/<遊戲>_api.csv`(官方 CSV 格式)。
- `python tools/build_json.py`:先處理 `api/`、`manual/`,再處理官方 CSV,**同期別以官方 CSV 為準**,輸出 `data/*.json`。
- `node tools/fetch_latest.mjs`:與既有資料同期別但號碼不同 = 衝突,不寫入、結束碼 1(等人工確認)。`--dry` 只檢查不寫檔。
- **自動更新**:`update-data.yml` 排程(GitHub cron 實測會延遲 6~8 小時,所以各有兩個備援,沒新資料不 commit):台灣三遊戲週一到六 21:29 + 備援 23:29、01:29;加州539 每天台灣 11:29 + 備援 13:29、15:29(2026-10-15 各提早 1 小時;冬令 11 月起開獎在台灣 10:30,仍在 11:29 之前)。流程:抓取 → 重建 JSON → 驗證 → commit(先 `pull --rebase`)→ 觸發 `pages.yml` → 缺漏檢查(`check_gaps.mjs`)。有 `concurrency` 與 10 分鐘 timeout。**台灣與加州兩個抓取步驟互相隔離**(`continue-on-error`,腳本內每個遊戲也各自判斷):一邊失敗,另一邊照樣 commit 發布,最後「回報失敗」步驟讓整個工作標紅、寄通知。手動:Actions 頁面 → update-data → Run workflow。
- **資料更新時間**:`tools/stamp_meta.mjs`(update-data 在重建 JSON 後執行)只在某遊戲的 `data/*.json` 有變動時,才把當下時間寫進 `data/meta.json`;網頁「開獎」與「統計」分頁以台灣時間顯示「網站資料更新於…」。沒新資料時 meta 不變、不會多 commit。
- 網頁「從官網更新」把新資料存在**使用者自己的瀏覽器**(標示「本機」),不會寫回 repo。

### 加州539(California Fantasy 5)資料管線
- 上游調查結論見 `docs/decisions.md` 2026-10-13。重點:**官網 calottery.com 擋台灣 IP**(你的瀏覽器與本機程式都 403),只有 GitHub Actions(美國)連得上;官網介面只開放最近約 182 期,沒有 CSV 下載。
- **每日更新**:`update-data.yml` 的加州 cron(見上)與一步 `node tools/fetch_ca539.mjs`(官網介面通常 1 次請求;若既有資料比第 1 頁最舊一期還早,會自動多翻頁接上,最多約 182 期;再久的缺口照樣寫入抓到的部分,但結束碼 1 提醒人工補 `history/manual/`)。**在台灣本機跑會失敗,不是 bug。**
- **歷史**:2010-04-06 起來自 lottery.net,已用 `--backfill` 一次性寫入 `history/api/加州539_api.csv`(6024 期),寫入前與官網重疊 182 期逐期一致。期別 = 開獎日期 YYYYMMDD(不是官方期號)。
- 已知缺口:lottery.net 2011~2015 年約 10 天無資料(日期清單在 decisions.md)。無銷售額/獎金。
- 價格 US$1/注是我設的,**使用者尚未確認**(`js/core/games.js`)。

## 5. 測試與驗證
```bash
node tools/check_data.mjs          # 資料:號碼數/範圍/重複/期別重複/日期遞增
node tools/test_engine.mjs         # 驗證、CSV、合併
node tools/test_stats.mjs          # 核心統計(手算樣本 + 卡方 p 值)
node tools/test_stats_more.mjs     # 其餘統計
node tools/test_recipes.mjs        # 配方、包牌、特別號選號
node tools/test_strategies.mjs     # 一鍵策略、覆蓋、過濾
node tools/test_backtest.mjs       # 回測(含不洩漏未來資料、特別號回測)
node tools/test_official.mjs       # 官網抓取(假 fetch,不連網)
node tools/test_presets.mjs        # 回測組合按鈕
node tools/test_presets_extra.mjs  # 特別號/第二區回測組合
node tools/test_ca539.mjs          # 加州539 解析/交叉比對、尾號、引用最後一期、+n 包牌
node tools/check_gaps.mjs          # 期數缺漏:台灣期別連號、加州每天一期(已知缺的 10 天除外);也印最新一期距今幾天
node tools/test_ui.mjs             # 網頁冒煙測試:無頭 Chrome 點過 4 遊戲 × 5 分頁、統計全部區塊、選號、回測、本機資料新增/刪除/復原、快速切換競態(約 1 分鐘)
```
CI(`check.yml`)在每次 push 跑資料驗證與上述全部測試,含 `test_ui.mjs`(用 runner 內建 Chrome,透過 DevTools 協定,不裝任何套件;本機會自動找 Chrome,或設 `CHROME_PATH`)。改 UI 後本機先跑一次 `node tools/test_ui.mjs`。

## 6. 未完成 / 待決
**未做 / 待驗證(加州539 相關)**
- **加州539 每日更新**:2026-10-13 已在 Actions 手動執行 `update-data` 驗證成功(官網取得 50 期、無衝突)。加州539 的專屬排程已實跑過(2026-10-14:`schedule` 6 次全成功,第一槍 04:29 UTC 的排程實際 09:39 UTC 才跑,晚約 5 小時;當時官網最新仍是 10-13,新增 0 期是正常的,10-14 那期要台灣 10-15 09:30 才開獎)。2026-10-15 起排程各提早 1 小時(台灣 11:29/13:29/15:29),**提早後的第一次排程待確認**。加州開獎 18:30 太平洋時間 = 台灣 09:30(夏令)/10:30(11 月 1 日起冬令),官網約開獎後 30 分鐘內就有結果。
- **排程延遲實測**(2026-10-12~14):台灣三遊戲 `schedule` 兩次分別晚了約 8 小時 17 分、6 小時 24 分才跑(都成功並自動 commit、發布)。所以主排程改 :29,各加 +2h、+4h 兩個備援。
- **決定不做**:網頁上的「補觸發 Actions」按鈕(公開靜態站不能放 token;使用者資料晚了可用「開獎」分頁的手動輸入/匯入 CSV 自己補,存在自己的瀏覽器)。
- **說明文字待補(使用者尚未決定)**:統計頁「尾數」、「連號/鄰號」沒有隨機理論值可比;加州539 約 10 天缺資料的提醒只在說明頁的資料出處,統計頁沒有。
- 加州539 的回測組合/策略排名是用 `--only 加州539` 產生(其餘三個遊戲的檔案沒動)。
- 加州539 約 10 天缺資料;若之後找到來源可補進 `history/manual/`。

**未做**
- 第二區/特別號沒有均衡型、冷熱混合等多號策略(只有 1~數個號碼,不適用);已有統計來源 + 兩種加權隨機。
- 沒有在真的手機、Safari、Firefox 上驗證過畫面(只用電腦版 Chrome 無頭模式 375~480px 寬;已逐頁量過沒有橫向超出,統計頁表格改為各自橫向捲動)。
- (已驗證)自動更新「有新資料時」自動 commit 並重新發布:2026-10-13、10-14 兩次排程都由 github-actions[bot] commit「資料更新」並觸發 pages。
- 官網 CSV 與 API 的**使用條款未確認**。API 格式改版時抓取會失敗,手動輸入與 CSV 匯入是備援。

**可選的想法**
- 匯出 xlsx(來自 taiwan-lottery-dashboard 的做法,優先度低)。
- 保存「開出順序」`drawNumberAppear`(官方 CSV 沒有,統計價值低)。

## 6.5 2026-10-14 全系統審核修正
| # | 問題 | 修法 |
|---|---|---|
| 1 | 回測「目前配方」含「引用另一遊戲最新一期」必定失敗 | 回測頁另外載入被引用遊戲的資料;每期用「開獎日之前(不含當天)最近一期」,不洩漏未來;該日之前沒資料就略過該條目、隨機補(`job.js` `recipeFn`) |
| 2 | 選號頁用了「增加號碼」後回測配方失敗(條目超過 5 個) | 回測依序截斷到每注號碼數(`fitItems`) |
| 3 | 配方條目範圍「歷史全部 / 近 N 期」被統計頁全域範圍截斷 | `generateByRecipe` 新增 `full`(完整歷史),條目自訂範圍從它取;回測用「該期以前的完整歷史」(`backtest` 傳 `ctx.before()`) |
| 4 | 台灣任一遊戲失敗/衝突會擋住其他遊戲與加州539 的更新 | 腳本內每遊戲各自判斷;workflow 兩個抓取步驟 `continue-on-error`,最後統一回報失敗 |
| 5 | 快速切換遊戲/分頁,慢的舊載入會蓋掉新畫面(顯示錯的遊戲) | `app.js` render 序號,只有最新一次能寫入畫面(`test_ui.mjs` 用延遲載入重現並守住) |
| 6 | 「清除本機資料」說有備份但無法還原 | 新增「復原上一次變更」按鈕(`.bak` 互換,再按一次可換回) |
| 7 | 手動輸入打錯期別只能全部清除 | 本機資料每列有「刪除」;網站收錄同期別後本機那筆自動移除 |
| 8 | data/*.json 可能用到瀏覽器快取的舊版 | fetch 加 `cache: "no-cache"`(沒變只回 304) |
| 9 | 頁尾資料出處漏了加州539 | 改文字(頁尾與說明頁) |
| 10 | 加州539 每日只抓 50 期,停太久會缺洞 | 自動多翻頁接上;接不上時結束碼 1 提醒 |
| 11 | bot push 可能與人工 push 撞車 | commit 後 `git pull --rebase` 再 push |
| 12 | 回測組合/策略排名的 p 是多種子平均,不是真 p 值 | 介面標「p≈…多個種子的平均,僅供參考」,產生器加註解(檔案未重新產生) |
| 13 | 回測 Worker 載入失敗不會退回主執行緒 | Worker 尚未回訊息就出錯時改用主執行緒 |
| 14 | 每次切分頁都重抓 meta.json | 每次開網頁只讀一次 |
| + | CI 沒有網頁測試、沒有缺漏檢查 | 新增 `tools/test_ui.mjs`、`tools/check_gaps.mjs`,都進 `check.yml`;缺漏檢查也在 update-data 最後跑(只通知,不擋發布) |

## 7. 重要結論與決策(完整版見 `docs/decisions.md`)
- **回測結論:沒有任何策略穩定優於純隨機。** 全歷史(539 5,960 期、大樂透 2,147 期、威力彩 1,923 期)、2 種歷史窗口、3 個種子,共 180 次檢定、13 次 p<0.05,換種子即消失,校正多重比較後沒有一個成立。
- **回測組合按鈕**(主號與特別號/第二區皆有;第二區測試段 diff 全在 ±0.01 內,同樣無優勢):前半段歷史挑、後半段歷史驗證,介面上同時顯示兩段成績。測試段多半回到 0 附近;大樂透 4 個組合測試段約 +0.04~+0.05(最佳 p=0.042,但未校正且彼此相關),僅值得之後觀察。
- 定位:描述歷史 + 娛樂,所有選號頁面固定顯示免責聲明。不做「綜合評分」「高機率」之類說法。
- 大樂透特別號是開獎附加號,**投注時不用選**:選號頁只當「參考」,不計入注數/金額。威力彩第二區要選,可 1 個~全部 8 個(全包)。
- 每注金額:539 與大樂透 50 元、威力彩 100 元(2026-10-12 經使用者確認無誤,在 `js/core/games.js`)。
- 外部 5 個 repo 的分析在 `book/analysis/`(`SUMMARY.md`):只採用重試退避、workflow 設定、z-score/拖牌/AC 值;不採用評分、強制輪替、付費牆、Google Sheet、HTML 爬蟲。
- commit 作者信箱已改成 GitHub noreply(`300864627+tongxiaooppo-boop@users.noreply.github.com`),本機 git config 也已設定。作者名稱仍是 `MaxChang`。改寫前的備份 bundle 在暫存資料夾(`lotto-backup-before-rewrite.bundle`)。

## 8. 環境與踩坑
- Windows,Node 24、Python、`gh`(已登入 `tongxiaooppo-boop`,有 `workflow` 權限)、Chrome 在 `C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`。
- **Bash 工具遇到很長的多重 heredoc 指令會整段解析失敗而什麼都沒執行**:建立檔案請用 Write 工具,Bash 只放短指令。
- 中文檔名(`今彩539.json` 等)在 Windows 終端輸出會亂碼,是顯示問題不是資料問題;用 node/python 讀寫(UTF-8)即可。
- `history/` 內 `*.zip` 被 `.gitignore` 排除;`book/` 也被排除(內含他人 repo)。
- 重新產生回測組合:`node tools/preset_search.mjs`(539 約 4~5 分鐘;`--only 加州539` 只重算單一遊戲,其餘沿用,策略排名 `strategy_rank.mjs` 同)、`node tools/preset_search_extra.mjs`(數秒)。
- 一鍵策略排名(選號頁依回測排序)是**靜態檔** `js/core/strategy_rank.js`,**刻意不隨資料自動重算**(每次重算名次都會變、會讓自動更新多出無意義 commit);要更新手動跑 `node tools/strategy_rank.mjs`。
- UI 驗證踩坑:改完 JS 一定要在瀏覽器實際載入一次(曾有字串斷行造成整站卡在「載入中」,`node --check` 沒抓到);無頭 Chrome 要用全新 user-data-dir 才不會吃到舊快取。
- 本機 8000 埠的預覽伺服器可能還在背景執行(`start.bat` 或 `python -m http.server 8000`)。

- 經 Bash heredoc 跑 Python/Node 腳本改檔時,字串裡的反斜線跳脫(例如換行符號)會被轉成真的換行(2026-10-14 又踩一次,連寫這條筆記都中招),含反斜線的改動一律用 Edit 工具。

- **Actions 偶發失敗(2026-11-25 兩次,GitHub 端暫時故障,不用改程式)**:① `update-data` 資料已 commit/push 成功,但最後 `gh workflow run pages.yml` 回 HTTP 500 → 該輪沒觸發部署;② `pages` 的 deploy 步驟 `Fetching artifact metadata failed`。下一輪排程會再觸發 pages,11-26 起全部成功、網站資料沒缺。判讀方式:`gh run list` 看之後是否有成功的 `pages`;有就不用處理,沒有才手動 `gh workflow run pages.yml`。11-27 全部成功。
- 本機 repo 會落後遠端很多(資料 commit 都由 Actions 產生),動手前先 `git pull`。

## 8.5 加州539 相關踩坑
- 加州彩券官網擋台灣 IP:本機跑 `fetch_ca539.mjs` 必定 403(Windows 上還會多印一行 libuv 斷言訊息,可忽略)。要驗證只能走 Actions。
- **不要為了測試推臨時分支**:每次推送都觸發 `check`,缺資料的分支會失敗,使用者會收到一堆失敗通知(這次發生過)。
- `fetch_latest.mjs`(台灣)會跳過 `source: "ca"` 的遊戲;新增其他不同來源的遊戲時要比照處理,否則 `update-data` 會當掉(這次第一次手動跑就因此失敗)。
- 新增遊戲時要連動的地方:`games.js`、`build_json.py`、`backtest/index.js` 的 `prizeTier`、`preset_search.mjs --only`、`strategy_rank.mjs --only`、`update-data.yml`、`check.yml`、說明頁。
- 用 Python 寫含反斜線的 JS 字串會被跳脫吃掉(曾把 `\d` 寫成 `d`),這類改動用 Edit 工具。

## 9. 接手後建議的第一步
1. 開線上網站,用真手機看一遍四個分頁的版面(最大的未驗證風險),含加州539 與選號頁新的「增加 n 號」輸入欄、「尾號?」下拉。
2. 下一個開獎日後,到 repo 的 Actions 頁面確認 `update-data` 是否成功 commit 並重新發布。
3. 請使用者確認加州539 每注 US$1。
4. 決定要不要補 §6 的「未做」項目。

## 8.6 台灣官網擋 GitHub IP(2026-12-02)
- 2026-12-01 21:41 起,台灣彩券官網對 GitHub Actions(美國)與 Cloudflare Workers(SJC)一律回 403;從台灣的電腦與手機連線正常(官網有開 CORS)。加州539 則相反,只放行美國 IP,所以兩邊各要一個不同國家的 IP。
- 決定:Actions 繼續跑加州539 與發布;**台灣三個遊戲由使用者不定期在電腦點 `update-tw.bat`**(pull → 抓 → 驗證 → commit → push → 觸發 pages)。漏掉的期數下次會自動補。Actions 的台灣步驟保留(官網哪天放行就恢復自動),失敗只當警告、不再讓整個工作失敗。
- 也可在網站按「從官網更新」(只存在該裝置瀏覽器,不寫回專案)。
- 試過 Cloudflare Worker 實驗(`taiwan-feed`,已刪除),結果 403 不可行。官方沒有開放資料可替代(data.gov.tw 無開獎號碼)。
- 不要用偽裝 header 去繞官網限制。

## 8.7 手機框與開獎頁改版(2026-12-23)
- **電腦打開 = 畫面中間一個 390x844 手機框**,框內 iframe 載入同一網址加 `?app=1`;手機、平板、窄於 700px 的視窗沒有框。想看不套框的畫面就加 `?app=1`,`tools/test_ui.mjs` 也是測這個網址。
- 套框時 `<html>` 有 `desk` class,`app.js` 看到就不啟動。
- **白字的底色用 `--pink-deep`**(對比 4.5 以上),原本的 `--pink` 只用在沒有文字的地方(長條、熱力圖)。可點的東西至少 44px、最小字 12px。
- 「從官網更新」在每個分頁都按得到(加州539 隱藏)。更新完重畫開獎/統計/選號;**回測不重畫**,避免清掉結果。失敗明細放 `ui.syncReport`,在「開獎」最上面顯示一次。
- 開獎頁的「自訂」展開後可輸入期數或選日期,兩者只有一個生效。**輸入欄和按鈕只建立一次、不要隨狀態重建**,否則打字會失去焦點、打完直接點按鈕第一下沒反應。

## 8.8 改版「開獎球」風格(2026-12-23,hallmark＋unslop)
- 使用者決定不再沿用揪咖漫畫風,從四個樣稿選定。原則:**介面安靜,只有球有顏色**。一種圓角(12,巢狀內層 8)、沒有框線和陰影。
- 顏色:深綠 `--accent`=已選取或主要動作、紅字=刪除與錯誤、金=目前分頁。球依十位數上色(`--b0`~`--b4`),紫=特別號/第二區,黑色外圈=與上一期重複;圖例在開獎頁。
- 球一律用 `widgets.js` 的 `ball()`(會帶 `data-d`),不要自己組 `<span class="ball">`。統計看特別號時,外層加 `extra-balls`,全部變紫色。
- 字級 12/14/16/18/22,間距走 4 的倍數,色碼都在 `:root`。
- 統計的 20 個項目固定 5 欄 4 列;新增項目時字數不要超過 4 個。名稱與數值的清單用 `facts()`,會折行的表頭用 `brk()`。
- 介面文字用全形「，：；」;標題不放 PRD 的 S1~S21 編號(對照仍在 `docs/PRD.md`)。
