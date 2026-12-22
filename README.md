# 運動用品商店

[English](README.en.md)

一間可以實際下單的運動用品網路商店。挑顏色、挑尺寸、放進購物車、結帳，店家那一邊可以管理顧客、商品和訂單。

<p align="center">
  <img src="docs/screenshots/store.png" width="49%" alt="store">
  <img src="docs/screenshots/database.png" width="49%" alt="database">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="49%" alt="customers">
  <img src="docs/screenshots/views.png" width="49%" alt="views">
</p>

在商店按鍵盤 `D` 就能切到店家管理畫面，每個動作背後的 SQL 會顯示在畫面上。畫面裡的顧客和訂單都是示範資料。

## 打開來玩

電腦要有 SQL Server 和 .NET 8 SDK。

1. 下載這個專案並解壓縮（右上角 Code → Download ZIP）。
2. 雙擊 `server/start.bat`，等瀏覽器自己打開。

伺服器名稱預設是 `localhost\SQLSERVER2025`，你的不一樣就改 `server/appsettings.json`。只想看畫面的話，直接打開 `index.html` 就好，不用裝任何東西。

## 裡面用了什麼

SQL Server（8 張資料表、6 個檢視表、5 個預存程序、3 個觸發程序）、C# ASP.NET Core、HTML、CSS、JavaScript。

資料庫的程式在 `database/`，後端在 `server/`，網頁是 `index.html` 和 `js/`。
