BEGIN TRY

BEGIN TRAN;

CREATE TABLE [dbo].[InsurancePolicy] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [institution] NVARCHAR(1000) NOT NULL,
    [startDate] DATETIME2 NOT NULL,
    [maturityDate] DATETIME2 NOT NULL,
    [sumInsured] DECIMAL(18,2) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [InsurancePolicy_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [InsurancePolicy_pkey] PRIMARY KEY CLUSTERED ([id])
);

CREATE NONCLUSTERED INDEX [InsurancePolicy_userId_idx]
ON [dbo].[InsurancePolicy]([userId]);

CREATE NONCLUSTERED INDEX [InsurancePolicy_maturityDate_idx]
ON [dbo].[InsurancePolicy]([maturityDate]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
