BEGIN TRY

BEGIN TRAN;

CREATE TABLE [dbo].[OtherAsset] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [provider] NVARCHAR(1000),
    [accountReference] NVARCHAR(1000),
    [investedAmount] DECIMAL(18,2),
    [currentValue] DECIMAL(18,2) NOT NULL,
    [valueAsOf] DATETIME2 NOT NULL,
    [notes] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [OtherAsset_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [OtherAsset_pkey] PRIMARY KEY CLUSTERED ([id])
);

CREATE NONCLUSTERED INDEX [OtherAsset_userId_idx]
ON [dbo].[OtherAsset]([userId]);

CREATE NONCLUSTERED INDEX [OtherAsset_type_idx]
ON [dbo].[OtherAsset]([type]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
