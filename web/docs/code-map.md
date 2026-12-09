# 程式導覽

這份由 `python/code_map.py` 產生，程式改了重跑一次就會更新行號。

## 架構

```
瀏覽器（index.html、js/app.js）
   │  js/store.js 判斷資料來源
   ├─ 直接開 index.html → 本機示範資料（data/data.js）
   └─ 從 C# 伺服器開 → fetch /api/... → server/Program.cs → server/ShopRepository.cs → SQL Server（運動用品商店）
```

## 新增、修改、刪除、查詢在哪裡

| 功能 | 畫面操作 | 前端 | 資料層 | API 路由 | SQL |
|---|---|---|---|---|---|
| 新增商品 | 後台 → 商品與顧客 → 新增商品 | `js/app.js` 第 996 行 | `js/store.js` 第 85 行 | `server/Program.cs` 第 44 行 | `server/ShopRepository.cs` 第 106 行 |
| 修改商品 | 後台 → 商品與顧客 → 編輯 | `js/app.js` 第 996 行 | `js/store.js` 第 85 行 | `server/Program.cs` 第 45 行 | `server/ShopRepository.cs` 第 115 行 |
| 刪除商品 | 後台 → 商品與顧客 → 刪除 | `js/app.js` 第 977 行 | `js/store.js` 第 95 行 | `server/Program.cs` 第 46 行 | `server/ShopRepository.cs` 第 144 行 |
| 新增顧客 | 後台 → 商品與顧客 → 顧客管理 → 新增顧客 | `js/app.js` 第 1036 行 | `js/store.js` 第 134 行 | `server/Program.cs` 第 48 行 | `server/ShopRepository.cs` 第 167 行 |
| 修改顧客 | 後台 → 商品與顧客 → 顧客管理 → 編輯 | `js/app.js` 第 1036 行 | `js/store.js` 第 134 行 | `server/Program.cs` 第 49 行 | `server/ShopRepository.cs` 第 172 行 |
| 刪除顧客 | 後台 → 商品與顧客 → 顧客管理 → 刪除 | `js/app.js` 第 988 行 | `js/store.js` 第 145 行 | `server/Program.cs` 第 50 行 | `server/ShopRepository.cs` 第 186 行 |
| 新增訂單（結帳） | 前台 → 購物車 → 前往結帳 → 確認下單 | `js/app.js` 第 608 行 | `js/store.js` 第 154 行 | `server/Program.cs` 第 52 行 | `server/ShopRepository.cs` 第 200 行 |
| 修改訂單狀態 | 後台 → 訂單管理 → 點一筆 → 狀態 → 儲存 | `js/app.js` 第 760 行 | `js/store.js` 第 165 行 | `server/Program.cs` 第 53 行 | `server/ShopRepository.cs` 第 226 行 |
| 刪除訂單 | 後台 → 訂單管理 → 點一筆 → 刪除訂單 | `js/app.js` 第 759 行 | `js/store.js` 第 178 行 | `server/Program.cs` 第 55 行 | `server/ShopRepository.cs` 第 238 行 |
| 執行預存程序 | 後台 → 商品與顧客 → 預存程序 → 執行 | `js/app.js` 第 880 行 | `js/store.js` 第 62 行 | `server/Program.cs` 第 59 行 | `server/ShopRepository.cs` 第 299 行 |
| 讀取觸發程序與狀態紀錄 | 後台 → 商品與顧客 → 觸發程序；訂單管理 → 點一筆 → 狀態紀錄 | `js/app.js` 第 944 行 | `js/store.js` 第 124 行 | `server/Program.cs` 第 58 行 | `server/ShopRepository.cs` 第 263 行 |
| 讀取檢視表 | 後台 → 商品與顧客 → 檢視表 | `js/app.js` 第 924 行 | `js/store.js` 第 66 行 | `server/Program.cs` 第 57 行 | `server/ShopRepository.cs` 第 251 行 |
| 查詢全部資料 | 打開網頁時 | `js/app.js` 第 53 行 | `js/store.js` 第 70 行 | `server/Program.cs` 第 42 行 | `server/ShopRepository.cs` 第 40 行 |

## SQL 檔

| 檔案 | 內容 |
|---|---|
| `database/01_建立資料表.sql` | CREATE TABLE（8 張表，含訂單狀態紀錄）、主鍵、外鍵、CHECK、UNIQUE、索引 |
| `database/02_新增資料.sql` | INSERT 一年的示範資料（由 `python/export_sql.py` 產生） |
| `database/03_建立檢視表.sql` | 6 個檢視表：訂單金額、顧客 RFM、商品銷售、顧客公開資料（隱藏欄位）、熱銷前五名（TOP）、上架商品（可更新） |
| `database/04_查詢範例.sql` | WHERE、LIKE、BETWEEN、GROUP BY／HAVING、INNER／LEFT JOIN、子查詢、INTERSECT／EXCEPT |
| `database/05_新增修改刪除.sql` | 在 SSMS 示範 INSERT、UPDATE、DELETE、ALTER TABLE，以及外鍵、CHECK、UNIQUE 擋錯 |
| `database/06_檢視表操作.sql` | 查詢檢視表、透過檢視表 INSERT／UPDATE、WITH CHECK OPTION、DROP VIEW |
| `database/07_建立預存程序.sql` | 5 個預存程序：傳入參數、OUTPUT、預設值參數、RETURN；修改訂單狀態、刪除商品由網站呼叫（刪除會經過觸發程序） |
| `database/08_預存程序操作.sql` | 在 SSMS 用 EXEC 執行每個預存程序，調價用交易包起來再 ROLLBACK |
| `database/09_建立觸發程序.sql` | 3 個觸發程序：AFTER UPDATE 自動記錄訂單狀態、AFTER INSERT＋ROLLBACK 擋下架商品、INSTEAD OF DELETE 把買過的商品改成下架 |
| `database/10_觸發程序操作.sql` | 在 SSMS 觸發每個觸發程序，看 inserted／deleted 的效果，用交易包起來再 ROLLBACK |
| `database/normalization.md` | 未正規化 → 1NF → 2NF → 3NF → BCNF |
| `database/diagrams/er_model.png` | ER 圖（實體、關係、屬性、多值屬性、複合屬性、三元關係） |
| `database/diagrams/schema.png` | 資料表關聯圖（主鍵、外鍵、一對多） |

## 資料同步

- `python/generate_data.py`：產生一年的模擬資料（CSV）
- `python/export_sql.py`：CSV → `database/02_新增資料.sql`
- `python/sync_from_db.py`：SQL Server 目前的資料 → CSV → `data/data.js`（離線展示和資料庫一致）
