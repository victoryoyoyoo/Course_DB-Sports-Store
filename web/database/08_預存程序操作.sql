USE 運動用品商店;
GO

-- 在 SSMS 一段一段反白執行，看結果和訊息

-- 1. 傳入參數＋RETURN
DECLARE @結果 INT;
EXEC @結果 = 查詢顧客訂單_PROC 'C002';
IF @結果 = 0 PRINT N'C002：查到訂單';
EXEC @結果 = 查詢顧客訂單_PROC 'C999';
IF @結果 = 1 PRINT N'C999：沒有這位顧客';
GO

-- 2. OUTPUT 傳出參數
DECLARE @件數 INT, @金額 INT;
EXEC 商品銷售統計_PROC 'P06', @件數 OUTPUT, @金額 OUTPUT;
PRINT N'P06 賣了 ' + CONVERT(VARCHAR, @件數) + N' 件，共 ' + CONVERT(VARCHAR, @金額) + N' 元';
SELECT @件數 AS 銷售件數, @金額 AS 銷售金額;
GO

-- 3. 預設值參數：沒給折數就用 0.9
--    用交易包起來，看完結果就 ROLLBACK，示範資料不會被改掉
BEGIN TRAN;
DECLARE @筆數 INT;
EXEC 分類調價_PROC @分類名稱 = N'配件', @筆數 = @筆數 OUTPUT;
PRINT N'配件打 9 折，改了 ' + CONVERT(VARCHAR, @筆數) + N' 個商品';
EXEC 分類調價_PROC N'鞋款', 0.8, @筆數 OUTPUT;
PRINT N'鞋款打 8 折，改了 ' + CONVERT(VARCHAR, @筆數) + N' 個商品';
ROLLBACK;
GO

-- 4. 網站修改訂單狀態用的程序：RETURN 2 代表狀態不對，資料庫不會被改
DECLARE @結果 INT;
EXEC @結果 = 修改訂單狀態_PROC 'O00001', N'退貨';
PRINT N'改成「退貨」的結果：' + CONVERT(VARCHAR, @結果);
GO

-- 5. 網站刪除商品用的程序：P01 已經有人買過，觸發程序把它改成下架，RETURN 2
--    用交易包起來，看完就 ROLLBACK，P01 維持上架
BEGIN TRAN;
DECLARE @結果 INT;
EXEC @結果 = 刪除商品_PROC 'P01';
PRINT N'刪除 P01 的結果：' + CONVERT(VARCHAR, @結果);
SELECT 商品編號, 商品名稱, 上架 FROM 商品 WHERE 商品編號 = 'P01';
ROLLBACK;
GO

-- 6. 看資料庫裡有哪些預存程序
SELECT name AS 預存程序, create_date AS 建立時間
FROM sys.procedures
ORDER BY name;
GO
