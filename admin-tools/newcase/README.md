# 新案行政作業助手（GitHub Pages 正式版）

最新修訂日期：115.12.02；網站製作人 王瑄葆。

完整靜態網站位於本目錄。所有文件解析、摘要、核對、Word/PDF 生成、預覽、四份文件審閱、壓縮下載與直接列印，均在使用者瀏覽器執行。不需要 ChatGPT Sites、API 金鑰或後端。入口為 index.html；沒有 iframe、meta refresh 或自動跳轉原站。

`assets/` 包含字型、PDF worker、PDF/Word 預覽與生成套件及官方 LOGO；`templates/` 包含三份空白 DOCX，`assets/home.pdf` 與 `respite.pdf` 為兩份空白 PDF。原站沒有 Excel 匯出模組，不額外改變文件格式。

`source/` 保留完整已審查的原始碼、框架/後端架構、套件版本鎖定檔、建置與測試、模板維護腳本。現行網站以靜態模式運作，該處的 Worker、登入和資料庫架構均未在 GitHub Pages 啟用。無 node_modules、真實個案資料、密碼或主機秘密值；demo-referral.html 及測試案例為明示的虛構資料。

維護：在 source/ 執行 `node scripts/intake/build-static.mjs`，將 source/dist/ 的內容複製到本目錄即可。Node.js >=22.13；只有執行開發測試才需先 npm ci。使用 GitHub Pages 或 HTTP 靜態伺服器，勿以 file:// 開啟。

原 ChatGPT Sites 網站保留不動。移植只修改 admin-tools/newcase/。

GitHub 移植版的 PDF 套填字型以 fill-font-final.zip 無損儲存，內含完整原始 fill-font-final.ttf；由原已內附的 JSZip 在瀏覽器解壓。字型內容 SHA-256 與原站完全一致，不需額外服務或瀏覽器擴充。
