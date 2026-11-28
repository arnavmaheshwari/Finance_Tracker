BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[Reminder] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [amount] DECIMAL(18,2),
    [date] DATETIME2 NOT NULL,
    [time] NVARCHAR(1000),
    [recurrence] NVARCHAR(1000) NOT NULL CONSTRAINT [Reminder_recurrence_df] DEFAULT 'NONE',
    [notes] NVARCHAR(1000),
    [snoozedUntil] DATETIME2,
    [completedAt] DATETIME2,
    [nextOccurrence] DATETIME2 NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Reminder_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [Reminder_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Reminder_userId_idx] ON [dbo].[Reminder]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Reminder_date_idx] ON [dbo].[Reminder]([date]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Reminder_nextOccurrence_idx] ON [dbo].[Reminder]([nextOccurrence]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
