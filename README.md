# 運動用品商店

[English](README.en.md)

資料庫課程的線上商店系統：SQL Server、C# ASP.NET Core 8，前端是 HTML、CSS、JavaScript。商品、顧客和訂單都是示範資料。

<p align="center">
  <img src="docs/screenshots/store.png" width="420" alt="商店首頁">
  <img src="docs/screenshots/database.png" width="420" alt="資料庫總覽">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="420" alt="顧客管理">
  <img src="docs/screenshots/views.png" width="420" alt="檢視表">
</p>

## 功能

- 商店：商品瀏覽（12 種配色）、收藏、購物車、結帳、我的訂單
- 店家端（在商店按鍵盤 `D`，或網址加 `#db`）：顧客、商品、訂單的新增、修改、刪除、查詢，每次操作會顯示執行的 SQL
- 資料庫：8 張資料表、6 個檢視表、5 個預存程序、3 個觸發程序

## 執行

需要 SQL Server 和 .NET 8 SDK。

1. 在 `server` 資料夾執行 `dotnet run`，或雙擊 `server/start.bat`
2. 第一次啟動會自動建立資料庫
3. 打開 http://localhost:5080

伺服器設定在 `server/appsettings.json`，預設用 Windows 驗證連 `localhost\SQLSERVER2025`，資料庫名稱 `運動用品商店`。

直接打開 `index.html` 也能看畫面，但只用示範資料，不會連資料庫。

## 程式在哪

| 內容 | 位置 |
|---|---|
| 建立資料表 | `database/01_建立資料表.sql` |
| 檢視表 | `database/03_建立檢視表.sql` |
| 預存程序 | `database/07_建立預存程序.sql` |
| 觸發程序 | `database/09_建立觸發程序.sql` |
| 查詢、新增修改刪除 | `database/04_查詢範例.sql`、`database/05_新增修改刪除.sql` |
| 前端 | `index.html`、`style.css`、`js/` |
| 後端 | `server/Program.cs`、`server/ShopRepository.cs` |
| 正規化與 ER 圖 | `database/normalization.md` |
| 各功能的程式位置 | `docs/code-map.md` |
