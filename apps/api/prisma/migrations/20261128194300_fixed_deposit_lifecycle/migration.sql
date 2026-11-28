BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[FixedDeposit]
ADD [closedAt] DATETIME2,
    [closureAmount] DECIMAL(18,2),
    [closureAccountId] NVARCHAR(1000);

CREATE NONCLUSTERED INDEX [FixedDeposit_closureAccountId_idx]
ON [dbo].[FixedDeposit]([closureAccountId]);

ALTER TABLE [dbo].[FixedDeposit]
ADD CONSTRAINT [FixedDeposit_closureAccountId_fkey]
FOREIGN KEY ([closureAccountId]) REFERENCES [dbo].[SavingsAccount]([id])
ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
