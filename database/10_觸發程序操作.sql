USE 運動用品商店;
GO

-- 在 SSMS 一段一段反白執行，看結果和訊息
-- 每段都用交易包起來，看完就 ROLLBACK，示範資料不會被改掉

-- 1. AFTER UPDATE：改訂單狀態，紀錄表自動多一筆
BEGIN TRAN;
UPDATE 訂單 SET 狀態 = N'已出貨' WHERE 訂單編號 = 'O00001';
UPDATE 訂單 SET 狀態 = N'已完成' WHERE 訂單編號 = 'O00001';
SELECT * FROM 訂單狀態紀錄 WHERE 訂單編號 = 'O00001' ORDER BY 紀錄編號;
ROLLBACK;
GO

-- 2. AFTER INSERT＋ROLLBACK：先把 P08 下架，再拿 P08 下單，會被擋下
BEGIN TRY
    BEGIN TRAN;
    UPDATE 商品 SET 上架 = 0 WHERE 商品編號 = 'P08';
    INSERT INTO 訂單 (訂單編號, 顧客編號, 訂購日期, 狀態, 付款方式, 收件縣市)
    VALUES ('O99998', 'C002', CAST(GETDATE() AS DATE), N'已成立', N'信用卡', N'台北市');
    INSERT INTO 訂單明細 (訂單編號, 項次, 商品編號, 顏色代碼, 尺寸, 數量, 成交單價)
    VALUES ('O99998', 1, 'P08', 'teal', N'單一尺寸', 1, 450);
    COMMIT;
END TRY
BEGIN CATCH
    PRINT N'被觸發程序擋下：' + ERROR_MESSAGE();
    IF @@TRANCOUNT > 0 ROLLBACK;
END CATCH;
SELECT COUNT(*) AS 訂單O99998有沒有存進去 FROM 訂單 WHERE 訂單編號 = 'O99998';
SELECT 商品編號, 上架 FROM 商品 WHERE 商品編號 = 'P08';
GO

-- 3. INSTEAD OF DELETE：刪除有人買過的 P01，沒有被刪，而是變成下架
BEGIN TRAN;
DELETE FROM 商品 WHERE 商品編號 = 'P01';
SELECT 商品編號, 商品名稱, 上架 FROM 商品 WHERE 商品編號 = 'P01';
ROLLBACK;
GO

-- 4. 看資料庫裡有哪些觸發程序、掛在哪張表
SELECT 觸發程序.name AS 觸發程序, OBJECT_NAME(觸發程序.parent_id) AS 資料表,
       CASE WHEN 觸發程序.is_instead_of_trigger = 1 THEN 'INSTEAD OF' ELSE 'AFTER' END AS 類型,
       觸發程序.create_date AS 建立時間
FROM sys.triggers AS 觸發程序
ORDER BY 觸發程序.name;
GO
