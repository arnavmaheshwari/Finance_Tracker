BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[MutualFund]
ADD [schemeName] NVARCHAR(1000),
    [historySyncedAt] DATETIME2;

CREATE TABLE [dbo].[MutualFundNavHistory] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [fundId] NVARCHAR(1000) NOT NULL,
    [nav] DECIMAL(18,8) NOT NULL,
    [navDate] DATETIME2 NOT NULL,
    [syncedAt] DATETIME2 NOT NULL CONSTRAINT [MutualFundNavHistory_syncedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [MutualFundNavHistory_pkey] PRIMARY KEY CLUSTERED ([id])
);

CREATE UNIQUE NONCLUSTERED INDEX [MutualFundNavHistory_fundId_navDate_key]
ON [dbo].[MutualFundNavHistory]([fundId], [navDate]);

CREATE NONCLUSTERED INDEX [MutualFundNavHistory_userId_fundId_navDate_idx]
ON [dbo].[MutualFundNavHistory]([userId], [fundId], [navDate]);

ALTER TABLE [dbo].[MutualFundNavHistory]
ADD CONSTRAINT [MutualFundNavHistory_fundId_fkey]
FOREIGN KEY ([fundId]) REFERENCES [dbo].[MutualFund]([id])
ON DELETE CASCADE ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
