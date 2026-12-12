USE 運動用品商店;
GO

-- 1. 傳入參數＋RETURN：查一位顧客的所有訂單（直接查訂單金額檢視）
--    RETURN 0 找到、1 沒有這位顧客、2 有這位顧客但沒有訂單
IF OBJECT_ID(N'查詢顧客訂單_PROC') IS NOT NULL DROP PROC 查詢顧客訂單_PROC;
GO
CREATE PROC 查詢顧客訂單_PROC
    @顧客編號 VARCHAR(10)
AS
IF NOT EXISTS (SELECT * FROM 顧客 WHERE 顧客編號 = @顧客編號)
    RETURN 1;
SELECT 訂單編號, 訂購日期, 狀態, 件數, 小計
FROM 訂單金額檢視
WHERE 顧客編號 = @顧客編號
ORDER BY 訂購日期 DESC, 訂單編號 DESC;
IF @@ROWCOUNT = 0
    RETURN 2;
RETURN 0;
GO

-- 2. OUTPUT 傳出參數：一個商品賣了幾件、賣了多少錢（不算已取消的訂單）
IF OBJECT_ID(N'商品銷售統計_PROC') IS NOT NULL DROP PROC 商品銷售統計_PROC;
GO
CREATE PROC 商品銷售統計_PROC
    @商品編號 VARCHAR(10),
    @銷售件數 INT OUTPUT,
    @銷售金額 INT OUTPUT
AS
IF NOT EXISTS (SELECT * FROM 商品 WHERE 商品編號 = @商品編號)
    RETURN 1;
SELECT @銷售件數 = ISNULL(SUM(訂單明細.數量), 0),
       @銷售金額 = ISNULL(SUM(訂單明細.數量 * 訂單明細.成交單價), 0)
FROM 訂單明細 JOIN 訂單 ON 訂單.訂單編號 = 訂單明細.訂單編號
WHERE 訂單明細.商品編號 = @商品編號 AND 訂單.狀態 <> N'已取消';
RETURN 0;
GO

-- 3. 預設值參數：整個分類一起調價，沒給折數就打 9 折
--    @筆數 OUTPUT 傳回改了幾個商品；RETURN 1 沒有這個分類、2 折數超出範圍
IF OBJECT_ID(N'分類調價_PROC') IS NOT NULL DROP PROC 分類調價_PROC;
GO
CREATE PROC 分類調價_PROC
    @分類名稱 NVARCHAR(20),
    @折數     DECIMAL(3, 2) = 0.9,
    @筆數     INT OUTPUT
AS
IF NOT EXISTS (SELECT * FROM 分類 WHERE 分類名稱 = @分類名稱)
    RETURN 1;
IF @折數 < 0.5 OR @折數 > 1.5
    RETURN 2;
UPDATE 商品
SET 定價 = ROUND(定價 * @折數, 0)
WHERE 分類編號 = (SELECT 分類編號 FROM 分類 WHERE 分類名稱 = @分類名稱);
SET @筆數 = @@ROWCOUNT;
SELECT 商品.商品編號, 商品.商品名稱, 商品.定價 AS 新定價
FROM 商品 JOIN 分類 ON 分類.分類編號 = 商品.分類編號
WHERE 分類.分類名稱 = @分類名稱
ORDER BY 商品.商品編號;
RETURN 0;
GO

-- 4. 網站「資料庫操作 → 訂單 → 修改狀態」呼叫的程序
--    RETURN 1 找不到訂單、2 狀態不對
IF OBJECT_ID(N'修改訂單狀態_PROC') IS NOT NULL DROP PROC 修改訂單狀態_PROC;
GO
CREATE PROC 修改訂單狀態_PROC
    @訂單編號 VARCHAR(10),
    @狀態     NVARCHAR(4)
AS
IF @狀態 NOT IN (N'已成立', N'已出貨', N'已完成', N'已取消')
    RETURN 2;
UPDATE 訂單 SET 狀態 = @狀態 WHERE 訂單編號 = @訂單編號;
IF @@ROWCOUNT = 0
    RETURN 1;
RETURN 0;
GO

-- 5. 網站「資料庫操作 → 商品 → 刪除商品」呼叫的程序
--    有人買過的商品，DELETE 會被「刪除商品改下架_TRIGGER」改成下架（09_建立觸發程序.sql）
--    RETURN 0 刪掉了、1 找不到商品、2 有人買過，改成下架
IF OBJECT_ID(N'刪除商品_PROC') IS NOT NULL DROP PROC 刪除商品_PROC;
GO
CREATE PROC 刪除商品_PROC
    @商品編號 VARCHAR(10)
AS
IF NOT EXISTS (SELECT * FROM 商品 WHERE 商品編號 = @商品編號)
    RETURN 1;
DELETE FROM 商品 WHERE 商品編號 = @商品編號;
IF EXISTS (SELECT * FROM 商品 WHERE 商品編號 = @商品編號)
    RETURN 2;
RETURN 0;
GO
