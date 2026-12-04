-- InsureEdge_App_DEV: tables used only through raw SQL (no EF entity, so not in 002_app_schema.sql).
-- Hand-written; keep in step with the code that uses them. Safe to re-run.
SET NOCOUNT ON;
GO

-- ClaimRepository loss exposures (was PostgreSQL claim_loss_exposure, db/039 + db/040).
-- No legacy equivalent with the same shape: legacy LossExposure covers a different column set.
IF OBJECT_ID(N'dbo.[ClaimLossExposure]', N'U') IS NULL
CREATE TABLE [dbo].[ClaimLossExposure] (
    [Id]                              bigint IDENTITY(1,1) NOT NULL CONSTRAINT [PK_ClaimLossExposure] PRIMARY KEY,
    [ClaimId]                         bigint         NOT NULL,
    [ClientId]                        bigint         NOT NULL,
    [ClaimantName]                    nvarchar(200)  NOT NULL,
    [ClaimantType]                    nvarchar(80)   NOT NULL,
    [LossType]                        nvarchar(150)  NOT NULL,
    [LossConsequences]                nvarchar(250)  NOT NULL,
    [LossEstimate]                    decimal(18,2)  NOT NULL,
    [Currency]                        nvarchar(3)    NOT NULL CONSTRAINT [DF_ClaimLossExposure_Currency] DEFAULT N'USD',
    [Notes]                           nvarchar(max)  NULL,
    [CreatedBy]                       bigint         NULL,
    [CreatedOn]                       datetimeoffset NOT NULL CONSTRAINT [DF_ClaimLossExposure_CreatedOn] DEFAULT SYSDATETIMEOFFSET(),
    [UpdatedBy]                       bigint         NULL,
    [UpdatedOn]                       datetimeoffset NULL,
    [LossParty]                       nvarchar(30)   NULL,
    [ClaimantReference]               nvarchar(80)   NULL,
    [LossExposureTypeId]              bigint         NULL,
    [CoverageLimit]                   nvarchar(100)  NULL,
    [Severity]                        nvarchar(40)   NULL,
    [CauseOfLossId]                   bigint         NULL,
    [CauseOfLoss]                     nvarchar(250)  NULL,
    [PercentageAllocation]            decimal(5,2)   NULL,
    [PropertyUsable]                  bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_PropertyUsable] DEFAULT 0,
    [ContractorsInvolved]             bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_ContractorsInvolved] DEFAULT 0,
    [MoldSuspected]                   bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_MoldSuspected] DEFAULT 0,
    [AdditionalLivingExpenseRequired] bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_AdditionalLivingExpenseRequired] DEFAULT 0,
    [ContentDamage]                   bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_ContentDamage] DEFAULT 0,
    [SprinklerAlarmInstalled]         bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_SprinklerAlarmInstalled] DEFAULT 0,
    [LienholderInvolved]              bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_LienholderInvolved] DEFAULT 0,
    [AttorneyInvolved]                bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_AttorneyInvolved] DEFAULT 0,
    [DescriptionOfLoss]               nvarchar(max)  NULL,
    -- JSON document (was jsonb)
    [DamageDetails]                   nvarchar(max)  NOT NULL CONSTRAINT [DF_ClaimLossExposure_DamageDetails] DEFAULT N'[]'
        CONSTRAINT [CK_ClaimLossExposure_DamageDetails_Json] CHECK (ISJSON([DamageDetails]) = 1),
    [AdditionalServicesRequired]      bit            NOT NULL CONSTRAINT [DF_ClaimLossExposure_AdditionalServicesRequired] DEFAULT 0
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ClaimLossExposure_Claim' AND object_id = OBJECT_ID(N'dbo.[ClaimLossExposure]'))
    CREATE INDEX [IX_ClaimLossExposure_Claim] ON [dbo].[ClaimLossExposure] ([ClientId], [ClaimId]);
GO
