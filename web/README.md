# 運動用品商店

可以實際下單的運動用品商店，資料存在 SQL Server。

- 商店：商品（12 種配色）、收藏、購物車、結帳、我的訂單
- 資料庫操作（店家用，在商店按鍵盤 D 或網址加 `#db`，商店沒有入口按鈕）：顧客、商品、訂單的新增、修改、刪除、查詢，每次操作會顯示執行的 SQL，檢視表、預存程序、觸發程序可以直接看程式碼；查看檢視表、執行預存程序、看觸發程序自動寫的紀錄

## 執行

### 連 SQL Server

1. 第一次啟動會自動建立資料庫；也可以自己用 SSMS 依序執行 `database/01_建立資料表.sql`、`02_新增資料.sql`、`03_建立檢視表.sql`、`07_建立預存程序.sql`、`09_建立觸發程序.sql`（`04_查詢範例.sql` 是查詢範例，`05_新增修改刪除.sql`、`06_檢視表操作.sql`、`08_預存程序操作.sql`、`10_觸發程序操作.sql` 可以在 SSMS 一段一段執行）
2. 需要 .NET 8 SDK，在 `server` 資料夾執行 `dotnet run`，或雙擊 `server/start.bat`
3. 打開 http://localhost:5080

連線字串在 `server/appsettings.json`，預設是 `localhost\SQLSERVER2025`、資料庫 `運動用品商店`、Windows 驗證。

### 不連資料庫

直接用 Chrome 或 Edge 打開 `index.html`，會用 `data/data.js` 的示範資料，新增的內容存在瀏覽器裡。

## 檔案

- `index.html`、`style.css`、`js/`：網頁（`store.js` 決定資料來自 SQL Server 還是示範資料）
- `img/p/`：商品圖（11 種商品 × 12 色）
- `server/`：C# ASP.NET Core 伺服器，`ShopRepository.cs` 放所有 SQL
- `database/`：建表、資料、6 個檢視表、5 個預存程序、3 個觸發程序、查詢範例、新增修改刪除、檢視表、預存程序與觸發程序操作、正規化、ER 圖
- `data/`：CSV、網頁用的 `data.js`、`code.js`
- `python/`：產生資料、匯出 SQL、從資料庫同步、產生程式導覽
- `docs/code-map.md`：每個功能的程式位置
