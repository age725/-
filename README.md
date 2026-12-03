# 急診健保申覆小幫手（免 API・純前端 GitHub Pages 版）

專為台灣醫學中心急診科醫師設計的健保點數核刪申覆輔助網頁。採用 **純靜態前端（HTML / CSS / JS）**，完全不需要 API Key，也不儲存任何病人病歷，部署於 GitHub Pages 後即可在醫院診間電腦、值班室或個人裝置隨開即用。

## 核心特色

1. **零伺服器存檔・離開即清空**：所有病歷與檢驗結果僅暫存在瀏覽器當下分頁的記憶體中，關閉分頁或點擊頂部「🗑️ 一鍵清除全部資料」即徹底歸零。
2. **支援本機直接匯入急診病歷 PDF**：可點選或直接拖曳單份／多份醫院 HIS 匯出的急診病歷 PDF（含繁體中文 CMap 支援），透過 PDF.js **100% 於瀏覽器本機解析文字（絕不上傳雲端）**，並自動串接去識別化遮罩與 Prompt 打包。
3. **台灣病歷自動去識別化（PHI Redaction）**：於本機瀏覽器自動偵測並遮罩身分證字號、病歷號（Chart No.）、病人姓名、手機、市話、Email 與地址，同時**刻意保留病人年齡與性別**（若病歷為西元或民國出生年月日，會自動換算為「約 X 歲」後再遮罩精確生日），兼顧個資保護與急診臨床風險評估（如年齡相關決策指引）。
3. **急診臨床實證專家 Prompt 打包**：
   - 內建常見急診高頻核刪項目快選（Brain CT、Chest/Abd CT、CTA、D-dimer、hs-Troponin、PCT、NT-proBNP、Blood Culture、廣效抗生素、POCUS、急診留觀等）。
   - 針對台灣健保審查委員語境設計：客氣禮貌但立場堅定、強調急診時間急迫性與排除致命診斷、引用國際急診指引（ACEP / AHA / SSC / UpToDate）與風險評分（Wells / HEART / Canadian CT Head Rule 等），並反駁「事後陰性 ≠ 事前無適應症」之後見之明偏誤。
   - 嚴格指令要求 AI **忠於病歷事實、絕不捏造數據**。
4. **一鍵清理 Markdown 並複製 / A4 正式申覆單列印**：
   - 貼回 AI 產出的申覆文後，可一鍵清除 `**`、`###` 等 Markdown 符號，直接複製純文字貼入醫院 HIS 或健保 VPN 申覆系統。
   - 內建 `@media print` A4 正式排版，列印時自動隱藏所有介面與病歷原文，只印出乾淨正式的《全民健康保險醫療費用核減申覆說明書》與醫師簽章欄。

---

## 本機快速預覽（macOS / Windows）

此工具為純靜態網頁，直接用瀏覽器雙擊開啟 `index.html` 即可使用；或使用本機伺服器啟動：

- **macOS**：執行 `./start_mac.sh`（首次使用前先執行 `chmod +x start_mac.sh`）
- **Windows**：雙擊執行 `start_win.bat`

---

## 如何部署到 GitHub Pages（免費、3 分鐘完成）

1. 登入您的 [GitHub](https://github.com/)，點擊右上角 `+` → **New repository**。
2. Repository name 可取名為例如 `er-nhi-appeal-helper`（Public 公開即可；本專案不含任何金鑰與病歷資料），點擊 **Create repository**。
3. 將本資料夾內的 `index.html`、`styles.css`、`app.js`、`README.md`、`.gitignore` 上傳（或透過 Git push）到該 Repository 的 `main` 分支。
4. 進入該 Repository 的 **Settings** → 左側選單點選 **Pages**。
5. 在 **Build and deployment** → **Source** 選擇 **Deploy from a branch**，Branch 選擇 `main`、資料夾選擇 `/ (root)`，點擊 **Save**。
6. 等待約 1 分鐘重新整理頁面，上方即會出現您的專屬網址（例如 `https://<您的帳號>.github.io/er-nhi-appeal-helper/`），在醫院電腦打開網址並加入書籤即可永久免費使用！

---

## 檔案結構

- `index.html`：主頁面與 A4 正式列印排版區塊
- `styles.css`：臨床醫療風格樣式表與 `@media print` 列印規則
- `app.js`：本機個資去識別化引擎、急診申覆 Prompt 打包器、Markdown 清理與列印控制
- `start_mac.sh` / `start_win.bat`：雙平台本機預覽啟動腳本
- `.gitignore`：資安與環境忽略清單

---

## 關鍵字與標籤

#急診醫學 #健保申覆 #健保核刪 #醫療實證 #去識別化 #GitHubPages #Prompt工程 #臨床工具 [[急診健保申覆小幫手]] [[健保點數核減申覆]] [[臨床醫學]]
