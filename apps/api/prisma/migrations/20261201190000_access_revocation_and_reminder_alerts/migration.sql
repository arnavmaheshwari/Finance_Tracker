BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[User]
ADD [tokenVersion] INT NOT NULL CONSTRAINT [User_tokenVersion_df] DEFAULT 0;

ALTER TABLE [dbo].[Reminder]
ADD [closingNotes] NVARCHAR(2000),
    [alertAcknowledgedAt] DATETIME2,
    [alertSnoozedUntil] DATETIME2;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
