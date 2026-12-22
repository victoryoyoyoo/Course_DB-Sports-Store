# Sports Goods Store

[繁體中文](README.md)

An online store built for a database course: SQL Server, C# ASP.NET Core 8, and plain HTML, CSS and JavaScript. All products, customers and orders are sample data.

<p align="center">
  <img src="docs/screenshots/store.png" width="420" alt="Store">
  <img src="docs/screenshots/database.png" width="420" alt="Database overview">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="420" alt="Customers">
  <img src="docs/screenshots/views.png" width="420" alt="Views">
</p>

## Features

- Store: product browsing (12 colors), favorites, cart, checkout, my orders
- Back office (press `D` in the store, or add `#db` to the address): create, update, delete and search customers, products and orders, showing the SQL behind each action
- Database: 8 tables, 6 views, 5 stored procedures, 3 triggers

## Run

Requires SQL Server and the .NET 8 SDK.

1. Run `dotnet run` in `server`, or double-click `server/start.bat`
2. The database is created on first start
3. Open http://localhost:5080

Server settings are in `server/appsettings.json`. The default is Windows authentication against `localhost\SQLSERVER2025`.

Opening `index.html` directly shows the pages with sample data only, without a database.

## Where the code is

| Part | Path |
|---|---|
| Tables | `database/01_建立資料表.sql` |
| Views | `database/03_建立檢視表.sql` |
| Stored procedures | `database/07_建立預存程序.sql` |
| Triggers | `database/09_建立觸發程序.sql` |
| Queries and data changes | `database/04_查詢範例.sql`, `database/05_新增修改刪除.sql` |
| Front end | `index.html`, `style.css`, `js/` |
| Back end | `server/Program.cs`, `server/ShopRepository.cs` |
