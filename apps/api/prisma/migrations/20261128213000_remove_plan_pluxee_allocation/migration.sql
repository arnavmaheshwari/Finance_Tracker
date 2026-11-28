BEGIN TRY

BEGIN TRAN;

ALTER TABLE [dbo].[MonthlyPlanCategory]
DROP CONSTRAINT [MonthlyPlanCategory_pluxeeAmount_df];

ALTER TABLE [dbo].[MonthlyPlanCategory]
DROP COLUMN [pluxeeAmount];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
