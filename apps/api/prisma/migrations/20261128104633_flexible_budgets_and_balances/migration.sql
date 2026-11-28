BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[AccountTransfer] ALTER COLUMN [toAccountId] NVARCHAR(1000) NULL;
ALTER TABLE [dbo].[AccountTransfer] ADD [toPaymentSourceId] NVARCHAR(1000);

-- AlterTable
ALTER TABLE [dbo].[PaymentSource] ADD [currentBalance] DECIMAL(18,2);
EXEC sys.sp_executesql N'
UPDATE [dbo].[PaymentSource]
SET [currentBalance] = 0
WHERE [type] NOT IN (''UPI'', ''DEBIT_CARD'', ''BANK_TRANSFER'');
';

-- AlterTable
ALTER TABLE [dbo].[Transaction] ADD [accountId] NVARCHAR(1000);
ALTER TABLE [dbo].[Transaction] ADD [balanceApplied] BIT NOT NULL CONSTRAINT [Transaction_balanceApplied_df] DEFAULT 0;

-- CreateTable
CREATE TABLE [dbo].[MonthlyPlanCategory] (
    [id] NVARCHAR(1000) NOT NULL,
    [planId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [amount] DECIMAL(18,2) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [MonthlyPlanCategory_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [MonthlyPlanCategory_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [MonthlyPlanCategory_planId_name_key] UNIQUE NONCLUSTERED ([planId],[name])
);

-- Move the existing fixed budgets into the flexible category table.
INSERT INTO [dbo].[MonthlyPlanCategory]
    ([id], [planId], [name], [amount], [createdAt], [updatedAt])
SELECT
    LOWER(CONVERT(NVARCHAR(36), NEWID())),
    [existingPlan].[id],
    categories.[name],
    categories.[amount],
    SYSUTCDATETIME(),
    SYSUTCDATETIME()
FROM [dbo].[MonthlyPlan] AS [existingPlan]
CROSS APPLY (VALUES
    (N'Rent', [existingPlan].[rent]),
    (N'Food', [existingPlan].[food]),
    (N'Medicines', [existingPlan].[medicines]),
    (N'Investments', [existingPlan].[investments]),
    (N'Transport', [existingPlan].[transport]),
    (N'Utilities', [existingPlan].[utilities]),
    (N'Other', [existingPlan].[other])
) AS categories([name], [amount]);

-- AlterTable
ALTER TABLE [dbo].[MonthlyPlan] DROP COLUMN [food],
[investments],
[medicines],
[other],
[rent],
[transport],
[utilities];

-- CreateIndex
CREATE NONCLUSTERED INDEX [MonthlyPlanCategory_planId_idx] ON [dbo].[MonthlyPlanCategory]([planId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AccountTransfer_toPaymentSourceId_idx] ON [dbo].[AccountTransfer]([toPaymentSourceId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_accountId_idx] ON [dbo].[Transaction]([accountId]);

-- AddForeignKey
ALTER TABLE [dbo].[Transaction] ADD CONSTRAINT [Transaction_accountId_fkey] FOREIGN KEY ([accountId]) REFERENCES [dbo].[SavingsAccount]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccountTransfer] ADD CONSTRAINT [AccountTransfer_toPaymentSourceId_fkey] FOREIGN KEY ([toPaymentSourceId]) REFERENCES [dbo].[PaymentSource]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MonthlyPlanCategory] ADD CONSTRAINT [MonthlyPlanCategory_planId_fkey] FOREIGN KEY ([planId]) REFERENCES [dbo].[MonthlyPlan]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
