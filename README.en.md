# Sports Goods Store

[繁體中文](README.md)

An online sports shop you can actually order from. Pick a color and size, add to cart and check out. The shop side manages customers, products and orders.

<p align="center">
  <img src="docs/screenshots/store.png" width="49%" alt="store">
  <img src="docs/screenshots/database.png" width="49%" alt="database">
</p>
<p align="center">
  <img src="docs/screenshots/customers.png" width="49%" alt="customers">
  <img src="docs/screenshots/views.png" width="49%" alt="views">
</p>

Press `D` in the store to switch to the shop side, where the SQL behind each action is shown on screen. All customers and orders are sample data. The interface is in Traditional Chinese.

## Try it

You need SQL Server and the .NET 8 SDK.

1. Download and unzip this project (Code → Download ZIP).
2. Double-click `server/start.bat` and wait for the browser to open.

The server name defaults to `localhost\SQLSERVER2025`; change it in `server/appsettings.json` if yours differs. To just look around, open `index.html` directly. Nothing to install.

## Built with

SQL Server (8 tables, 6 views, 5 stored procedures, 3 triggers), C# ASP.NET Core, HTML, CSS and JavaScript.

Database scripts are in `database/`, the back end in `server/`, and the pages are `index.html` and `js/`.
