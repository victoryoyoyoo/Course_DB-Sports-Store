# 運動用品商店

[English](README.en.md)

資料庫課程做的線上商店：SQL Server 存資料，C# ASP.NET Core 8 當後端，前端用 HTML、CSS、JavaScript。顧客和訂單都是模擬的示範資料。

<p align="center">
  <img src="docs/screenshots/store.png" width="49%" alt="商店首頁">
  <img src="docs/screenshots/database.png" width="49%" alt="資料庫總覽">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="49%" alt="顧客管理">
  <img src="docs/screenshots/views.png" width="49%" alt="檢視表">
</p>

## 功能

- **商店**：瀏覽商品（每件 12 種配色）、收藏、購物車、結帳、查看自己的訂單
- **店家端**：顧客、商品、訂單的新增、修改、刪除、查詢，每次操作都會顯示執行的 SQL

在商店按鍵盤 `D`，或在網址加上 `#db`，就能切到店家端。這是示範用途，沒有做登入。

## 資料庫設計

8 張資料表：顧客、商品、分類、顏色、商品尺寸、訂單、訂單明細、訂單狀態紀錄。

<p align="center"><img src="database/diagrams/er_model.png" width="760" alt="ER 圖"></p>

正規化過程寫在 [database/normalization.md](database/normalization.md)。

| 種類 | 名稱 |
|---|---|
| 檢視表（6） | 訂單金額、顧客 RFM、商品銷售、顧客公開資料、熱銷商品前五名、上架商品 |
| 預存程序（5） | 查詢顧客訂單、商品銷售統計、分類調價、修改訂單狀態、刪除商品 |
| 觸發程序（3） | 訂單狀態紀錄、下架商品不能下單、刪除商品改下架 |

## 執行

需要 SQL Server 和 .NET 8 SDK。

1. 打開 `server/appsettings.json`，確認伺服器名稱。預設是 `localhost\SQLSERVER2025`，Windows 驗證。
2. 在 `server` 資料夾執行 `dotnet run`，或雙擊 `server/start.bat`。
3. 打開 <http://localhost:5080>。第一次啟動會自動建立 `運動用品商店` 資料庫。

直接打開 `index.html` 也能看畫面，但只用示範資料，不會連資料庫。

## 程式在哪

| 內容 | 位置 |
|---|---|
| 建立資料表 | [database/01_建立資料表.sql](database/01_建立資料表.sql) |
| 檢視表 | [database/03_建立檢視表.sql](database/03_建立檢視表.sql) |
| 預存程序 | [database/07_建立預存程序.sql](database/07_建立預存程序.sql) |
| 觸發程序 | [database/09_建立觸發程序.sql](database/09_建立觸發程序.sql) |
| 查詢範例 | [database/04_查詢範例.sql](database/04_查詢範例.sql) |
| 新增、修改、刪除 | [database/05_新增修改刪除.sql](database/05_新增修改刪除.sql) |
| 前端 | [index.html](index.html)、[style.css](style.css)、[js/](js) |
| 後端 | [server/Program.cs](server/Program.cs)、[server/ShopRepository.cs](server/ShopRepository.cs) |
| 每個功能的程式行號 | [docs/code-map.md](docs/code-map.md) |
