USE 運動用品商店;
GO

-- 觸發程序不用自己呼叫：資料表發生 INSERT／UPDATE／DELETE 時，資料庫會自動執行
-- 程序裡可以用兩張暫存表：inserted 是改之後（或新增）的資料，deleted 是改之前（或被刪）的資料

-- 1. AFTER UPDATE：訂單狀態一改，自動在「訂單狀態紀錄」記一筆（舊狀態 → 新狀態）
--    網站「資料庫操作 → 訂單 → 改狀態 → 儲存」就會觸發
IF OBJECT_ID(N'訂單狀態紀錄_TRIGGER') IS NOT NULL DROP TRIGGER 訂單狀態紀錄_TRIGGER;
GO
CREATE TRIGGER 訂單狀態紀錄_TRIGGER
ON 訂單
AFTER UPDATE
AS
IF UPDATE(狀態)
    INSERT INTO 訂單狀態紀錄 (訂單編號, 舊狀態, 新狀態)
    SELECT inserted.訂單編號, deleted.狀態, inserted.狀態
    FROM inserted JOIN deleted ON deleted.訂單編號 = inserted.訂單編號
    WHERE inserted.狀態 <> deleted.狀態;
GO

-- 2. AFTER INSERT＋ROLLBACK：已下架的商品不能下單
--    不管是網站結帳還是直接在 SSMS 新增訂單明細，都會被擋下，整筆訂單取消
IF OBJECT_ID(N'下架商品不能下單_TRIGGER') IS NOT NULL DROP TRIGGER 下架商品不能下單_TRIGGER;
GO
CREATE TRIGGER 下架商品不能下單_TRIGGER
ON 訂單明細
AFTER INSERT
AS
IF EXISTS (SELECT * FROM inserted JOIN 商品 ON 商品.商品編號 = inserted.商品編號
           WHERE 商品.上架 = 0)
BEGIN
    RAISERROR (N'商品已下架，不能下單。', 16, 1);
    ROLLBACK TRANSACTION;
END
GO

-- 3. INSTEAD OF DELETE：刪除商品時改做別的事
--    有人買過的商品不真的刪（舊訂單還要用），改成下架；沒人買過的才真的刪掉
--    網站「資料庫操作 → 商品 → 刪除」會經過這個觸發程序
IF OBJECT_ID(N'刪除商品改下架_TRIGGER') IS NOT NULL DROP TRIGGER 刪除商品改下架_TRIGGER;
GO
CREATE TRIGGER 刪除商品改下架_TRIGGER
ON 商品
INSTEAD OF DELETE
AS
UPDATE 商品
SET 上架 = 0
WHERE 商品編號 IN (SELECT 商品編號 FROM deleted)
  AND 商品編號 IN (SELECT 商品編號 FROM 訂單明細);
DELETE FROM 商品
WHERE 商品編號 IN (SELECT 商品編號 FROM deleted)
  AND 商品編號 NOT IN (SELECT 商品編號 FROM 訂單明細);
GO
