BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[MutualFund] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [folio] NVARCHAR(1000),
    [amc] NVARCHAR(1000),
    [amount] DECIMAL(18,2) NOT NULL,
    [startedAt] DATETIME2 NOT NULL,
    [sipEnabled] BIT NOT NULL CONSTRAINT [MutualFund_sipEnabled_df] DEFAULT 0,
    [sipAmount] DECIMAL(18,2),
    [sipDate] INT,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [MutualFund_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [MutualFund_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[FixedDeposit] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [bank] NVARCHAR(1000) NOT NULL,
    [principal] DECIMAL(18,2) NOT NULL,
    [interestRate] DECIMAL(8,4) NOT NULL,
    [startDate] DATETIME2 NOT NULL,
    [maturityDate] DATETIME2 NOT NULL,
    [maturityAmount] DECIMAL(18,2) NOT NULL,
    [closed] BIT NOT NULL CONSTRAINT [FixedDeposit_closed_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [FixedDeposit_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [FixedDeposit_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[SavingsAccount] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [bank] NVARCHAR(1000) NOT NULL,
    [nickname] NVARCHAR(1000),
    [currentBalance] DECIMAL(18,2) NOT NULL,
    [minimumBalance] DECIMAL(18,2) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [SavingsAccount_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [SavingsAccount_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[AccountTransfer] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [fromAccountId] NVARCHAR(1000) NOT NULL,
    [toAccountId] NVARCHAR(1000) NOT NULL,
    [amount] DECIMAL(18,2) NOT NULL,
    [date] DATETIME2 NOT NULL,
    [description] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [AccountTransfer_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [AccountTransfer_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MutualFund_userId_idx] ON [dbo].[MutualFund]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MutualFund_startedAt_idx] ON [dbo].[MutualFund]([startedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [FixedDeposit_userId_idx] ON [dbo].[FixedDeposit]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [FixedDeposit_maturityDate_idx] ON [dbo].[FixedDeposit]([maturityDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [SavingsAccount_userId_idx] ON [dbo].[SavingsAccount]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [SavingsAccount_bank_idx] ON [dbo].[SavingsAccount]([bank]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AccountTransfer_userId_idx] ON [dbo].[AccountTransfer]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AccountTransfer_date_idx] ON [dbo].[AccountTransfer]([date]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AccountTransfer_fromAccountId_idx] ON [dbo].[AccountTransfer]([fromAccountId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AccountTransfer_toAccountId_idx] ON [dbo].[AccountTransfer]([toAccountId]);

-- AddForeignKey
ALTER TABLE [dbo].[AccountTransfer] ADD CONSTRAINT [AccountTransfer_fromAccountId_fkey] FOREIGN KEY ([fromAccountId]) REFERENCES [dbo].[SavingsAccount]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccountTransfer] ADD CONSTRAINT [AccountTransfer_toAccountId_fkey] FOREIGN KEY ([toAccountId]) REFERENCES [dbo].[SavingsAccount]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
