BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[MonthlyPlan] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [month] DATETIME2 NOT NULL,
    [pluxeeSalary] DECIMAL(18,2) NOT NULL,
    [savingsSalary] DECIMAL(18,2) NOT NULL,
    [rent] DECIMAL(18,2) NOT NULL,
    [food] DECIMAL(18,2) NOT NULL,
    [medicines] DECIMAL(18,2) NOT NULL,
    [investments] DECIMAL(18,2) NOT NULL,
    [transport] DECIMAL(18,2) NOT NULL,
    [utilities] DECIMAL(18,2) NOT NULL,
    [other] DECIMAL(18,2) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [MonthlyPlan_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [MonthlyPlan_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [MonthlyPlan_userId_month_key] UNIQUE NONCLUSTERED ([userId],[month])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MonthlyPlan_userId_idx] ON [dbo].[MonthlyPlan]([userId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MonthlyPlan_month_idx] ON [dbo].[MonthlyPlan]([month]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
