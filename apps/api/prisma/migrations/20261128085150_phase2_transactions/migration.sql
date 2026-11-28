BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[PaymentSource] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [metadata] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [PaymentSource_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [PaymentSource_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Transaction] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [amount] DECIMAL(18,2) NOT NULL,
    [date] DATETIME2 NOT NULL,
    [category] NVARCHAR(1000) NOT NULL,
    [subCategory] NVARCHAR(1000) NOT NULL,
    [paymentSourceId] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [note] NVARCHAR(1000),
    [tags] NVARCHAR(1000),
    [billPaid] BIT,
    [reminderDate] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Transaction_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [Transaction_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [PaymentSource_userId_idx] ON [dbo].[PaymentSource]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [PaymentSource_type_idx] ON [dbo].[PaymentSource]([type]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_userId_idx] ON [dbo].[Transaction]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_date_idx] ON [dbo].[Transaction]([date]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_category_idx] ON [dbo].[Transaction]([category]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_subCategory_idx] ON [dbo].[Transaction]([subCategory]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Transaction_paymentSourceId_idx] ON [dbo].[Transaction]([paymentSourceId]);

-- AddForeignKey
ALTER TABLE [dbo].[Transaction] ADD CONSTRAINT [Transaction_paymentSourceId_fkey] FOREIGN KEY ([paymentSourceId]) REFERENCES [dbo].[PaymentSource]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
