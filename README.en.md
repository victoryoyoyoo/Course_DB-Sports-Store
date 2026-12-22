# Sports Goods Store

[繁體中文](README.md)

An online store built for a database course: data in SQL Server, a C# ASP.NET Core 8 back end, and a front end in plain HTML, CSS and JavaScript. Customers and orders are simulated sample data.

<p align="center">
  <img src="docs/screenshots/store.png" width="420" alt="Store front page">
  <img src="docs/screenshots/database.png" width="420" alt="Database overview">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="420" alt="Customer management">
  <img src="docs/screenshots/views.png" width="420" alt="Views">
</p>

The interface and the database objects are in Traditional Chinese.

## Features

- **Store**: browse products (12 colors each), favorites, cart, checkout, order history
- **Back office**: create, update, delete and search customers, products and orders, with the SQL behind each action shown on screen

Press `D` in the store, or add `#db` to the address, to open the back office. It is a demo and has no sign-in.

## Database design

8 tables: customers, products, categories, colors, product sizes, orders, order items and order status history.

<p align="center"><img src="database/diagrams/er_model.png" width="760" alt="ER diagram"></p>

The normalization steps are in [database/normalization.md](database/normalization.md).

| Kind | What they do |
|---|---|
| Views (6) | order totals, customer RFM, product sales, public customer data, top five sellers, products on sale |
| Stored procedures (5) | orders of a customer, product sales report, price change by category, order status update, product removal |
| Triggers (3) | order status log, no orders for unlisted products, unlist instead of delete |

## Run

Requires SQL Server and the .NET 8 SDK.

1. Check the server name in `server/appsettings.json`. The default is `localhost\SQLSERVER2025` with Windows authentication.
2. Run `dotnet run` in `server`, or double-click `server/start.bat`.
3. Open http://localhost:5080. The database is created on first start.

Opening `index.html` directly shows the pages with sample data only, without a database.

## Where the code is

| Part | Path |
|---|---|
| Tables | [database/01_建立資料表.sql](database/01_建立資料表.sql) |
| Views | [database/03_建立檢視表.sql](database/03_建立檢視表.sql) |
| Stored procedures | [database/07_建立預存程序.sql](database/07_建立預存程序.sql) |
| Triggers | [database/09_建立觸發程序.sql](database/09_建立觸發程序.sql) |
| Sample queries | [database/04_查詢範例.sql](database/04_查詢範例.sql) |
| Data changes | [database/05_新增修改刪除.sql](database/05_新增修改刪除.sql) |
| Front end | [index.html](index.html), [style.css](style.css), [js/](js) |
| Back end | [server/Program.cs](server/Program.cs), [server/ShopRepository.cs](server/ShopRepository.cs) |
| Line numbers per feature | [docs/code-map.md](docs/code-map.md) |
