CREATE SEQUENCE [ProducerDraftIdSeq] START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE NO CYCLE;
GO


CREATE SEQUENCE [WsNumberSeq] START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE NO CYCLE;
GO


CREATE TABLE [BulkUploadAudit] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [FileName] nvarchar(500) NOT NULL,
    [Status] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_BulkUploadAudit] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [CauseOfLoss] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(200) NOT NULL,
    CONSTRAINT [PK_CauseOfLoss] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimCoverage] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NULL,
    [Coverage] nvarchar(100) NULL,
    [CauseOfLoss] nvarchar(500) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [CoverageLimit] nvarchar(100) NULL,
    [IsHOPhyscialDamage] bit NULL,
    [IsHOPersonalLiability] bit NULL,
    CONSTRAINT [PK_ClaimCoverage] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimCoverageAsset] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimCoverageId] bigint NOT NULL,
    [AssetName] nvarchar(200) NOT NULL,
    CONSTRAINT [PK_ClaimCoverageAsset] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimInitiationChannel] (
    [Id] smallint NOT NULL IDENTITY,
    [Name] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_ClaimInitiationChannel] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Client] (
    [Id] bigint NOT NULL IDENTITY,
    [CompanyName] nvarchar(100) NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [ClientCode] nvarchar(50) NULL,
    [Status] nvarchar(50) NOT NULL,
    [ClientOnboardingdate] date NULL,
    [TypeOfCompany] nvarchar(50) NULL,
    [NAICCode] nvarchar(50) NULL,
    [RegisteredTradeMark] nvarchar(500) NULL,
    [ClientRegistrationDate] date NULL,
    [DomicileCountry] text NULL,
    [StateOfDomicile] nvarchar(50) NULL,
    [StateAllowedtooperate] text NULL,
    [FederalTaxID] nvarchar(50) NULL,
    [OwnedBy] nvarchar(50) NULL,
    [NumberofEmployees] nvarchar(10) NULL,
    [EstDirectWrittenPremium] nvarchar(50) NULL,
    [YearBusinessStarted] nvarchar(50) NULL,
    [BusinessDescription] nvarchar(1000) NULL,
    [EmailId] nvarchar(max) NULL,
    [TelephoneNumber] nvarchar(50) NULL,
    [TelephoneNumberCC] nchar(10) NULL,
    [Extension] int NULL,
    [ClientURL] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Client] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ConsequenceOfLoss] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(200) NOT NULL,
    CONSTRAINT [PK_ConsequenceOfLoss] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [CoverageType] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(200) NOT NULL,
    [ClaimType] nvarchar(100) NULL,
    CONSTRAINT [PK_CoverageType] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [DocumentPackagePart] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [PackageCode] nvarchar(60) NOT NULL,
    [SortOrder] int NOT NULL,
    [PartType] nvarchar(20) NOT NULL,
    [ProductDocumentName] nvarchar(200) NULL,
    [BlobPath] nvarchar(500) NULL,
    [StateDocumentKind] nvarchar(40) NULL,
    [IsRequired] bit NOT NULL,
    [IsActive] bit NOT NULL,
    CONSTRAINT [PK_DocumentPackagePart] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [HBRater_ExcessFloodCoverage] (
    [Id] bigint NOT NULL IDENTITY,
    [Type] nvarchar(50) NULL,
    [TypeOfBuilding] nvarchar(50) NULL,
    [BuildingDescription] nvarchar(500) NULL,
    [BaseFloodElevation] int NULL,
    [FloodZone] nvarchar(50) NULL,
    [PValue] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_HBRater_ExcessFloodCoverage] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [HBRater_HRHexzone] (
    [Id] bigint NOT NULL IDENTITY,
    [HRHexzones] nvarchar(50) NULL,
    [Hurricanerateper1000] decimal(37,8) NULL,
    [Tornado] decimal(37,8) NULL,
    [Hail] decimal(37,8) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_HBRater_HRHexzone] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [HBRater_LRHexzones] (
    [Id] bigint NOT NULL IDENTITY,
    [LRHexzones] nvarchar(50) NULL,
    [StateAbb] nvarchar(50) NULL,
    [Derechorateper1000] nvarchar(50) NULL,
    [XwindCombinedrate_allotherpe] nvarchar(50) NULL,
    [Earthquakerate] nvarchar(50) NULL,
    [sinkholerate] nvarchar(50) NULL,
    [Liabilityrates] decimal(37,8) NULL,
    [Flashfloodrates] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_HBRater_LRHexzones] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [HBRater_RatingWildfire] (
    [Id] bigint NOT NULL IDENTITY,
    [State] nvarchar(50) NULL,
    [K8] decimal(18,3) NULL,
    CONSTRAINT [PK_HBRater_RatingWildfire] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [HBRater_StateTaxSheet] (
    [Id] bigint NOT NULL IDENTITY,
    [STATE] nvarchar(50) NULL,
    [SurplusLines] decimal(37,8) NULL,
    [StampingFee] decimal(37,8) NULL,
    [FirePremiumTax] decimal(37,8) NULL,
    [Abbriviation] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_HBRater_StateTaxSheet] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ImpactedAsset] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(200) NOT NULL,
    CONSTRAINT [PK_ImpactedAsset] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [InsuranceProductCatalog] (
    [Id] bigint NOT NULL IDENTITY,
    [ProductName] nvarchar(75) NOT NULL,
    [Category] nvarchar(30) NOT NULL,
    [IsActive] bit NOT NULL,
    CONSTRAINT [PK_InsuranceProductCatalog] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Intermediary] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [IntermediaryCode] nvarchar(10) NOT NULL,
    [Status] nvarchar(10) NOT NULL,
    [IntermediaryName] nvarchar(50) NOT NULL,
    [DoingBusinessAs] nvarchar(50) NULL,
    [LegalEntity] nvarchar(50) NOT NULL,
    [FedralTaxId] nvarchar(10) NULL,
    [TypeOfIntermediary] nvarchar(50) NULL,
    [Country] nvarchar(50) NULL,
    [ResidentalState] nvarchar(50) NULL,
    [License] nvarchar(10) NULL,
    [OtherDescription] nvarchar(500) NULL,
    [AllowFullProducerVisibility] bit NULL,
    [LastStep] int NULL,
    [CommissionDisburseEmail] nvarchar(100) NULL,
    [StatusToggle] bit NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Intermediary] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Module] (
    [Id] bigint NOT NULL IDENTITY,
    [ModuleName] nvarchar(50) NOT NULL,
    [DisplayOrder] int NULL,
    CONSTRAINT [PK_Module] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [PolicyConfigurationRequestedBy] (
    [Code] nvarchar(20) NOT NULL,
    [Label] nvarchar(50) NOT NULL,
    [SortOrder] int NOT NULL,
    [IsActive] bit NOT NULL,
    [TypeOfCompany] nvarchar(30) NOT NULL,
    CONSTRAINT [PK_PolicyConfigurationRequestedBy] PRIMARY KEY ([Code])
);
GO


CREATE TABLE [PolicyEmailTemplate] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [TemplateCode] nvarchar(60) NOT NULL,
    [Subject] nvarchar(400) NOT NULL,
    [HtmlBody] nvarchar(max) NOT NULL,
    [IsActive] bit NOT NULL,
    CONSTRAINT [PK_PolicyEmailTemplate] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [PolicyNoticeUpload] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [PolicyId] bigint NOT NULL,
    [PolicyDocumentId] bigint NOT NULL,
    [NoticeKind] nvarchar(20) NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [EmailedOn] datetime2 NULL,
    CONSTRAINT [PK_PolicyNoticeUpload] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [PolicyTransactionType] (
    [Code] nvarchar(50) NOT NULL,
    [Label] nvarchar(100) NOT NULL,
    [SortOrder] int NOT NULL,
    CONSTRAINT [PK_PolicyTransactionType] PRIMARY KEY ([Code])
);
GO


CREATE TABLE [ProductDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [Name] nvarchar(50) NOT NULL,
    [PlumSailProcessId] nvarchar(50) NULL,
    [PlumsailUserId] nvarchar(50) NULL,
    [ClientMappingId] nvarchar(50) NULL,
    [BlobPath] nvarchar(1000) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] date NOT NULL,
    [Updatedby] bigint NULL,
    [UpdatedOn] date NULL,
    CONSTRAINT [PK_ProductDocument] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [RenewalNotice] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [PolicyId] bigint NOT NULL,
    [PolicyNumber] nvarchar(max) NOT NULL,
    [DaysBeforeExpiry] int NOT NULL,
    [NoticeType] nvarchar(max) NOT NULL,
    [NoticeSentDate] datetime2 NULL,
    [NoticeStatus] nvarchar(max) NOT NULL,
    [ExpiryDate] date NULL,
    [IntermediaryId] bigint NULL,
    [IntermediaryName] nvarchar(max) NOT NULL,
    [DeliveryMethod] nvarchar(max) NOT NULL,
    [DeliveryStatus] nvarchar(max) NOT NULL,
    [DeliveryDate] datetime2 NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_RenewalNotice] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ReportGroup] (
    [Id] bigint NOT NULL IDENTITY,
    [Name] nvarchar(80) NOT NULL,
    [SortOrder] int NOT NULL,
    CONSTRAINT [PK_ReportGroup] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ReportRecentActivity] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [UserId] bigint NOT NULL,
    [Action] nvarchar(20) NOT NULL,
    [TargetType] nvarchar(30) NOT NULL,
    [TargetId] bigint NOT NULL,
    [TargetName] nvarchar(255) NOT NULL,
    [OccurredOn] datetime2 NOT NULL,
    CONSTRAINT [PK_ReportRecentActivity] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ReportRunLog] (
    [Id] bigint NOT NULL IDENTITY,
    [DefinitionId] bigint NOT NULL,
    [StartedOn] datetime2 NOT NULL,
    [EndedOn] datetime2 NULL,
    [Status] nvarchar(20) NOT NULL,
    [Error] nvarchar(max) NULL,
    [GeneratedReportId] bigint NULL,
    CONSTRAINT [PK_ReportRunLog] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [StateCancellationDays] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [StateAbbreviation] nvarchar(2) NOT NULL,
    [NonPaymentDays] int NOT NULL,
    [IsActive] bit NOT NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_StateCancellationDays] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [StateDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [DocumentKind] nvarchar(40) NOT NULL,
    [StateAbbreviation] nchar(2) NOT NULL,
    [ProductDocumentName] nvarchar(200) NULL,
    [BlobPath] nvarchar(500) NULL,
    [FileName] nvarchar(260) NULL,
    [IsActive] bit NOT NULL,
    CONSTRAINT [PK_StateDocument] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [StoredReportFile] (
    [Id] bigint NOT NULL IDENTITY,
    [FileName] nvarchar(255) NOT NULL,
    [MimeType] nvarchar(150) NOT NULL,
    [SizeBytes] bigint NOT NULL,
    [Content] varbinary(max) NULL,
    [CreatedOn] datetime2 NOT NULL,
    CONSTRAINT [PK_StoredReportFile] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Submission] (
    [Id] nvarchar(20) NOT NULL,
    [ClientId] bigint NOT NULL,
    [Status] nvarchar(50) NOT NULL,
    [Data] nvarchar(max) NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_Submission] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [TempAdjuster] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [UserCode] nvarchar(30) NOT NULL,
    [FirstName] nvarchar(100) NULL,
    [MiddleName] nvarchar(100) NULL,
    [LastName] nvarchar(100) NULL,
    [DateOfBirth] nvarchar(30) NULL,
    [Ssn] nvarchar(80) NULL,
    [TaxId] nvarchar(80) NULL,
    [Role] nvarchar(100) NULL,
    [AdjusterType] nvarchar(100) NULL,
    [Status] nvarchar(40) NULL,
    [ClaimTypesHandled] nvarchar(200) NULL,
    [TerritoryType] nvarchar(100) NULL,
    [TerritoriesAssigned] nvarchar(1000) NULL,
    [PreferredCommunication] nvarchar(max) NULL,
    [TelephoneNumber] nvarchar(max) NULL,
    [Extension] nvarchar(max) NULL,
    [AlternativeTelephoneNumber] nvarchar(max) NULL,
    [EmailId] nvarchar(255) NULL,
    [RegisteredAddressLine1] nvarchar(max) NULL,
    [RegisteredAddressLine2] nvarchar(max) NULL,
    [RegisteredCountry] nvarchar(max) NULL,
    [RegisteredState] nvarchar(max) NULL,
    [RegisteredCity] nvarchar(max) NULL,
    [RegisteredCounty] nvarchar(max) NULL,
    [RegisteredZipCode] nvarchar(max) NULL,
    [RegisteredLatitude] nvarchar(max) NULL,
    [RegisteredLongitude] nvarchar(max) NULL,
    [MailingAddressLine1] nvarchar(max) NULL,
    [MailingAddressLine2] nvarchar(max) NULL,
    [MailingCountry] nvarchar(max) NULL,
    [MailingState] nvarchar(max) NULL,
    [MailingCity] nvarchar(max) NULL,
    [MailingCounty] nvarchar(max) NULL,
    [MailingZipCode] nvarchar(max) NULL,
    [MailingLatitude] nvarchar(max) NULL,
    [MailingLongitude] nvarchar(max) NULL,
    [PaymentMethod] nvarchar(max) NULL,
    [RatePerHour] nvarchar(max) NULL,
    [ComplianceFlag] nvarchar(max) NULL,
    [AccessJson] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_TempAdjuster] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Template] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [TemplateCode] nvarchar(50) NULL,
    [Status] bit NULL,
    [CurrentVersion] nvarchar(10) NULL,
    [TemplateName] nvarchar(100) NULL,
    [TemplateCategory] nvarchar(100) NULL,
    [InsuranceType] nvarchar(50) NULL,
    [SubjectLine] nvarchar(500) NULL,
    [Description] nvarchar(1000) NULL,
    [CreatedOn] datetime NULL,
    [CreatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [UpdatedBy] bigint NULL,
    [LineOfBusiness] bigint NOT NULL,
    CONSTRAINT [PK_Template] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [User] (
    [Id] bigint NOT NULL IDENTITY,
    [FirstName] nvarchar(50) NOT NULL,
    [LastName] nvarchar(50) NOT NULL,
    [Email] nvarchar(50) NOT NULL,
    [ClientId] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [UserCode] nvarchar(50) NULL,
    [Status] nvarchar(10) NULL,
    [StatusToggle] bit NOT NULL,
    [MiddleName] nvarchar(50) NULL,
    [Suffix] nvarchar(4) NULL,
    [DateofBirth] date NULL,
    [Gender] nvarchar(50) NULL,
    [Bio] nvarchar(1000) NULL,
    [IsRemoteWorking] nvarchar(10) NOT NULL,
    [IsManager] nvarchar(10) NOT NULL,
    [Department] nvarchar(50) NULL,
    [ReportsTo] bigint NULL,
    [TelephoneNumber] nvarchar(20) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [AltTelephoneNumber] nvarchar(20) NULL,
    [AltTelephoneNumberCC] nvarchar(10) NULL,
    [Extension] int NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_User] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [BulkUploadAudit_App] (
    [Id] bigint NOT NULL,
    [Module] nvarchar(50) NOT NULL,
    [TotalRecords] int NOT NULL,
    [ProcessedRecords] int NOT NULL,
    [ErrorFile] varbinary(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_BulkUploadAudit_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_BulkUploadAudit_App_BulkUploadAudit_Id] FOREIGN KEY ([Id]) REFERENCES [BulkUploadAudit] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CauseOfLossDescription] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimCoverageId] bigint NOT NULL,
    [ReducingDeductibleDescription] nvarchar(1000) NULL,
    [IsPercentile] bit NULL,
    [MaxLimit] decimal(18,2) NULL,
    [PercentileValue] decimal(18,8) NULL,
    [ReducedDeductible] decimal(18,2) NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [PercentileOfClaimCoverageId] bigint NULL,
    CONSTRAINT [PK_CauseOfLossDescription] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CauseOfLossDescription_ClaimCoverage_ClaimCoverageId] FOREIGN KEY ([ClaimCoverageId]) REFERENCES [ClaimCoverage] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CauseOfLossGroup] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimCoverageId] bigint NOT NULL,
    [GroupType] nvarchar(50) NULL,
    [IsPercentile] bit NULL,
    [PercentileValue] decimal(18,8) NULL,
    [MaxLimit] decimal(18,2) NULL,
    [ReducedGroupDeductibles] decimal(18,2) NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [PercentileOfClaimCoverageId] bigint NULL,
    CONSTRAINT [PK_CauseOfLossGroup] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CauseOfLossGroup_ClaimCoverage_ClaimCoverageId] FOREIGN KEY ([ClaimCoverageId]) REFERENCES [ClaimCoverage] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimCoverageLimit] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimCoverageId] bigint NULL,
    [AssetType] nvarchar(100) NULL,
    [BasicClaimCode] nvarchar(50) NULL,
    [BasicLimit] nvarchar(100) NULL,
    [BasicAggregateLimit] nvarchar(100) NULL,
    [BasicDeductible] nvarchar(100) NULL,
    [StandardClaimCode] nvarchar(50) NULL,
    [StandardLimit] nvarchar(100) NULL,
    [StandardAggregateLimit] nvarchar(100) NULL,
    [StandardDeductible] nvarchar(100) NULL,
    [PreferredClaimCode] nvarchar(50) NULL,
    [PreferredLimit] nvarchar(100) NULL,
    [PreferredAggregateLimit] nvarchar(100) NULL,
    [PreferredDeductible] nvarchar(100) NULL,
    [FromDate] datetime NULL,
    [ToDate] datetime NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [BasicIsPercentile] bit NULL,
    [BasicMaxLimit] decimal(18,2) NULL,
    [BasicPercentileValue] decimal(18,8) NULL,
    [StandardPercentile] bit NULL,
    [StandardMaxLimit] decimal(18,2) NULL,
    [StandardPercentileValue] decimal(18,8) NULL,
    [PreferredIsPercentile] bit NULL,
    [PreferredMaxLimit] decimal(18,2) NULL,
    [PreferredPercentileValue] decimal(18,8) NULL,
    [BasicPercentileOfClaimCoverageId] bigint NULL,
    [StandardPercentileOfClaimCoverageId] bigint NULL,
    [PreferredPercentileOfClaimCoverageId] bigint NULL,
    CONSTRAINT [PK_ClaimCoverageLimit] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimCoverageLimit_ClaimCoverage_ClaimCoverageId] FOREIGN KEY ([ClaimCoverageId]) REFERENCES [ClaimCoverage] ([Id])
);
GO


CREATE TABLE [Client_App] (
    [Id] bigint NOT NULL,
    [LogoFileName] nvarchar(max) NULL,
    [LogoContentType] nvarchar(max) NULL,
    [LogoData] varbinary(max) NULL,
    CONSTRAINT [PK_Client_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Client_App_Client_Id] FOREIGN KEY ([Id]) REFERENCES [Client] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [HBRater_RatingWildfire_App] (
    [Id] bigint NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_HBRater_RatingWildfire_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_HBRater_RatingWildfire_App_HBRater_RatingWildfire_Id] FOREIGN KEY ([Id]) REFERENCES [HBRater_RatingWildfire] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [InsuranceSubProduct] (
    [Id] bigint NOT NULL IDENTITY,
    [ProductId] bigint NOT NULL,
    [SubProductName] nvarchar(75) NOT NULL,
    [DisplayOrder] int NOT NULL,
    CONSTRAINT [PK_InsuranceSubProduct] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_InsuranceSubProduct_InsuranceProductCatalog_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [InsuranceProductCatalog] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NOT NULL,
    [AddressLine1] nvarchar(250) NULL,
    [AddressLine2] nvarchar(250) NULL,
    [Country] nvarchar(100) NULL,
    [State] nvarchar(100) NULL,
    [City] nvarchar(100) NULL,
    [County] nvarchar(100) NULL,
    [ZipCode] nvarchar(30) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_IntermediaryAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryAddress_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryContact] (
    [Id] bigint NOT NULL IDENTITY,
    [IntermediaryId] bigint NOT NULL,
    [Name] nvarchar(50) NULL,
    [Title] nvarchar(50) NULL,
    [TelephoneNumber] nchar(20) NULL,
    [AltTelephoneNumber] nchar(20) NULL,
    [Email] varchar(50) NULL,
    [IsPrimary] bit NOT NULL,
    [Extension] int NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpatedOn] datetime NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    CONSTRAINT [PK_IntermediaryContact] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryContact_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryNonResidentState] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NOT NULL,
    [State] nvarchar(50) NOT NULL,
    [License] nvarchar(10) NULL,
    CONSTRAINT [PK_IntermediaryNonResidentState] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryNonResidentState_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AppScreen] (
    [Id] bigint NOT NULL IDENTITY,
    [ScreenCode] nvarchar(50) NULL,
    [ScreenName] nvarchar(50) NOT NULL,
    [ModuleId] bigint NOT NULL,
    CONSTRAINT [PK_AppScreen] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AppScreen_Module_ModuleId] FOREIGN KEY ([ModuleId]) REFERENCES [Module] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ReportItem] (
    [Id] bigint NOT NULL IDENTITY,
    [GroupId] bigint NOT NULL,
    [Code] nvarchar(60) NOT NULL,
    [Label] nvarchar(160) NOT NULL,
    [PageTitle] nvarchar(180) NOT NULL,
    [ItemType] nvarchar(20) NOT NULL,
    [RoleVisibility] nvarchar(20) NOT NULL,
    [SortOrder] int NOT NULL,
    CONSTRAINT [PK_ReportItem] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ReportItem_ReportGroup_GroupId] FOREIGN KEY ([GroupId]) REFERENCES [ReportGroup] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AdjusterLicense] (
    [Id] bigint NOT NULL IDENTITY,
    [AdjusterId] bigint NOT NULL,
    [LicensedState] nvarchar(50) NULL,
    [LicenseNumber] nvarchar(50) NULL,
    [LicenseStartDate] date NULL,
    [LicenseExpirationdate] date NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_AdjusterLicense] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AdjusterLicense_TempAdjuster_AdjusterId] FOREIGN KEY ([AdjusterId]) REFERENCES [TempAdjuster] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Template_App] (
    [Id] bigint NOT NULL,
    [LineOfBusiness] nvarchar(200) NULL,
    CONSTRAINT [PK_Template_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Template_App_Template_Id] FOREIGN KEY ([Id]) REFERENCES [Template] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CauseOfLossGroupDescription] (
    [Id] bigint NOT NULL IDENTITY,
    [CauseOfLossGroupId] bigint NULL,
    [CauseOfLossDescriptionId] bigint NULL,
    CONSTRAINT [PK_CauseOfLossGroupDescription] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CauseOfLossGroupDescription_CauseOfLossDescription_CauseOfLossDescriptionId] FOREIGN KEY ([CauseOfLossDescriptionId]) REFERENCES [CauseOfLossDescription] ([Id]),
    CONSTRAINT [FK_CauseOfLossGroupDescription_CauseOfLossGroup_CauseOfLossGroupId] FOREIGN KEY ([CauseOfLossGroupId]) REFERENCES [CauseOfLossGroup] ([Id])
);
GO


CREATE TABLE [ClientAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [AddressType] nvarchar(20) NOT NULL,
    [AddressLine1] nvarchar(max) NULL,
    [AddressLine2] nvarchar(max) NULL,
    [Country] nvarchar(max) NULL,
    [State] nvarchar(max) NULL,
    [City] nvarchar(max) NULL,
    [County] nvarchar(max) NULL,
    [ZipCode] nvarchar(max) NULL,
    [Latitude] nvarchar(max) NULL,
    [Longitude] nvarchar(max) NULL,
    [IsManual] bit NOT NULL,
    [IsSameAsLegal] bit NOT NULL,
    CONSTRAINT [PK_ClientAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClientAddress_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClientContact] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [ContactType] nvarchar(20) NOT NULL,
    [SortOrder] int NOT NULL,
    [Name] nvarchar(max) NULL,
    [Suffix] nvarchar(max) NULL,
    [Title] nvarchar(max) NULL,
    [EmailId] nvarchar(max) NULL,
    [TelephoneNumber] nvarchar(max) NULL,
    [TelephoneNumberCc] nvarchar(max) NULL,
    [Extension] int NULL,
    [AltTelephoneNumber] nvarchar(max) NULL,
    [AltTelephoneNumberCc] nvarchar(max) NULL,
    CONSTRAINT [PK_ClientContact] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClientContact_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClientOffice] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [OfficeName] nvarchar(75) NOT NULL,
    [OfficeType] nvarchar(50) NULL,
    CONSTRAINT [PK_ClientOffice] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClientOffice_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Company] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [CompanyCode] nvarchar(50) NOT NULL,
    [CompanyName] nvarchar(75) NOT NULL,
    [Status] nvarchar(10) NOT NULL,
    [DomicileCountry] nvarchar(50) NULL,
    [StateOfDomicile] nvarchar(50) NULL,
    [NAICCode] nvarchar(50) NULL,
    [EmailId] nvarchar(50) NULL,
    [TelephoneNumber] nvarchar(50) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [Extension] int NULL,
    [FedralTaxId] nvarchar(50) NULL,
    [URL] nvarchar(500) NULL,
    [BusinessDescription] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Company] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Company_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Group] (
    [Id] bigint NOT NULL IDENTITY,
    [GroupCode] nvarchar(50) NOT NULL,
    [GroupName] nvarchar(75) NOT NULL,
    [GroupEmailId] nvarchar(50) NULL,
    [GroupLeader] bigint NOT NULL,
    [GroupDesc] nvarchar(1000) NULL,
    [Status] nvarchar(50) NOT NULL,
    [ClientID] bigint NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Group] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Group_Client_App_ClientID] FOREIGN KEY ([ClientID]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryCommission] (
    [Id] bigint NOT NULL IDENTITY,
    [IntermediaryId] bigint NOT NULL,
    [CompanyId] bigint NOT NULL,
    [ProductId] bigint NOT NULL,
    [SubProductId] bigint NOT NULL,
    [InsuranceType] nvarchar(50) NOT NULL,
    [juridictionState] nvarchar(1000) NOT NULL,
    [EffectiveDate] date NOT NULL,
    [NewBusinessCommission] nvarchar(10) NOT NULL,
    [RenewalCommission] nvarchar(10) NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_IntermediaryCommission] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryCommission_InsuranceProductCatalog_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [InsuranceProductCatalog] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_IntermediaryCommission_InsuranceSubProduct_SubProductId] FOREIGN KEY ([SubProductId]) REFERENCES [InsuranceSubProduct] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_IntermediaryCommission_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryContact_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_IntermediaryContact_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryContact_App_IntermediaryContact_Id] FOREIGN KEY ([Id]) REFERENCES [IntermediaryContact] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryNonResidentState_App] (
    [Id] bigint NOT NULL,
    [IsAvailableInSearch] bit NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_IntermediaryNonResidentState_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryNonResidentState_App_IntermediaryNonResidentState_Id] FOREIGN KEY ([Id]) REFERENCES [IntermediaryNonResidentState] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AppScreen_App] (
    [Id] bigint NOT NULL,
    [IsVisible] bit NOT NULL,
    CONSTRAINT [PK_AppScreen_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AppScreen_App_AppScreen_Id] FOREIGN KEY ([Id]) REFERENCES [AppScreen] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ReportCard] (
    [Id] bigint NOT NULL IDENTITY,
    [ItemId] bigint NOT NULL,
    [ReportCode] nvarchar(60) NOT NULL,
    [Title] nvarchar(180) NOT NULL,
    [Description] nvarchar(max) NOT NULL,
    [DefaultReportName] nvarchar(180) NOT NULL,
    [IsImplemented] bit NOT NULL,
    [SortOrder] int NOT NULL,
    CONSTRAINT [PK_ReportCard] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ReportCard_ReportItem_ItemId] FOREIGN KEY ([ItemId]) REFERENCES [ReportItem] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ReportFile] (
    [Id] bigint NOT NULL IDENTITY,
    [ItemId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NULL,
    [ProducerId] bigint NULL,
    [ReportName] nvarchar(255) NOT NULL,
    [ReportingPeriod] date NOT NULL,
    [IssuingCarrier] nvarchar(200) NULL,
    [CreatedOn] datetime2 NOT NULL,
    [StoredFileId] bigint NULL,
    CONSTRAINT [PK_ReportFile] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ReportFile_ReportItem_ItemId] FOREIGN KEY ([ItemId]) REFERENCES [ReportItem] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ReportFile_StoredReportFile_StoredFileId] FOREIGN KEY ([StoredFileId]) REFERENCES [StoredReportFile] ([Id]) ON DELETE SET NULL
);
GO


CREATE TABLE [TemplateDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [TemplateId] bigint NOT NULL,
    [DocumentName] nvarchar(500) NULL,
    [Version] decimal(8,2) NULL,
    [EffectiveStartDate] datetime NULL,
    [EffectiveEndDate] datetime NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [DocumentFile] varbinary(max) NULL,
    CONSTRAINT [PK_TemplateDocument] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TemplateDocument_Template_App_TemplateId] FOREIGN KEY ([TemplateId]) REFERENCES [Template_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [TemplateState] (
    [Id] bigint NOT NULL IDENTITY,
    [TemplateId] bigint NOT NULL,
    [State] nvarchar(50) NULL,
    CONSTRAINT [PK_TemplateState] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TemplateState_Template_App_TemplateId] FOREIGN KEY ([TemplateId]) REFERENCES [Template_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClientOffice_App] (
    [Id] bigint NOT NULL,
    [AddressLine1] nvarchar(max) NULL,
    [AddressLine2] nvarchar(max) NULL,
    [Country] nvarchar(max) NULL,
    [State] nvarchar(max) NULL,
    [City] nvarchar(max) NULL,
    [County] nvarchar(max) NULL,
    [ZipCode] nvarchar(max) NULL,
    [Latitude] nvarchar(max) NULL,
    [Longitude] nvarchar(max) NULL,
    [ContactName] nvarchar(max) NULL,
    [ContactSuffix] nvarchar(max) NULL,
    [ContactTitle] nvarchar(max) NULL,
    [ContactEmail] nvarchar(max) NULL,
    [ContactPhone] nvarchar(max) NULL,
    [ContactPhoneCc] nvarchar(max) NULL,
    [ContactExt] int NULL,
    [ContactAltPhone] nvarchar(max) NULL,
    [ContactAltPhoneCc] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetimeoffset NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetimeoffset NULL,
    CONSTRAINT [PK_ClientOffice_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClientOffice_App_ClientOffice_Id] FOREIGN KEY ([Id]) REFERENCES [ClientOffice] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Company_App] (
    [Id] bigint NOT NULL,
    [LogoFileName] nvarchar(max) NULL,
    [LogoContentType] nvarchar(max) NULL,
    [LogoData] varbinary(max) NULL,
    CONSTRAINT [PK_Company_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Company_App_Company_Id] FOREIGN KEY ([Id]) REFERENCES [Company] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Group_App] (
    [Id] bigint NOT NULL,
    [IsDepartment] bit NOT NULL,
    CONSTRAINT [PK_Group_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Group_App_Group_Id] FOREIGN KEY ([Id]) REFERENCES [Group] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryCommission_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_IntermediaryCommission_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryCommission_App_IntermediaryCommission_Id] FOREIGN KEY ([Id]) REFERENCES [IntermediaryCommission] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [IntermediaryScreenPermission] (
    [Id] bigint NOT NULL IDENTITY,
    [IntermediaryId] bigint NOT NULL,
    [ScreenId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [IsViewPermission] bit NOT NULL,
    [IsCreatePermission] bit NOT NULL,
    [IsEditPermission] bit NOT NULL,
    [IsDuplicatePermission] bit NOT NULL,
    [IsUploadPermission] bit NOT NULL,
    [IsDownloadPermission] bit NOT NULL,
    [IsViewSensitiveInfo] bit NOT NULL,
    [IsAccessSensitiveDoc] bit NOT NULL,
    [IsApproveReject] bit NOT NULL,
    CONSTRAINT [PK_IntermediaryScreenPermission] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryScreenPermission_AppScreen_App_ScreenId] FOREIGN KEY ([ScreenId]) REFERENCES [AppScreen_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_IntermediaryScreenPermission_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ReportDefinition] (
    [Id] bigint NOT NULL IDENTITY,
    [CardId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NULL,
    [ProducerId] bigint NULL,
    [ReportName] nvarchar(180) NOT NULL,
    [DateCriteria] nvarchar(40) NULL,
    [PeriodFrom] date NULL,
    [PeriodTo] date NULL,
    [FiltersJson] nvarchar(max) NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    [Status] nvarchar(20) NOT NULL,
    CONSTRAINT [PK_ReportDefinition] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ReportDefinition_ReportCard_CardId] FOREIGN KEY ([CardId]) REFERENCES [ReportCard] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [TemplateDocument_App] (
    [Id] bigint NOT NULL,
    [DocumentFile] nvarchar(500) NULL,
    [DocumentContent] nvarchar(max) NULL,
    CONSTRAINT [PK_TemplateDocument_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TemplateDocument_App_TemplateDocument_Id] FOREIGN KEY ([Id]) REFERENCES [TemplateDocument] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClientOfficeContact] (
    [Id] bigint NOT NULL IDENTITY,
    [OfficeId] bigint NOT NULL,
    [SortOrder] int NOT NULL,
    [Name] nvarchar(max) NULL,
    [Suffix] nvarchar(max) NULL,
    [Title] nvarchar(max) NULL,
    [EmailId] nvarchar(max) NULL,
    [TelephoneNumber] nvarchar(max) NULL,
    [TelephoneNumberCc] nvarchar(max) NULL,
    [Extension] int NULL,
    [AltTelephoneNumber] nvarchar(max) NULL,
    [AltTelephoneNumberCc] nvarchar(max) NULL,
    CONSTRAINT [PK_ClientOfficeContact] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClientOfficeContact_ClientOffice_App_OfficeId] FOREIGN KEY ([OfficeId]) REFERENCES [ClientOffice_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Address] (
    [Id] bigint NOT NULL IDENTITY,
    [CompanyId] bigint NULL,
    [AddressType] nvarchar(50) NOT NULL,
    [AddressLine1] nvarchar(500) NULL,
    [AddressLine2] nvarchar(500) NULL,
    [Country] nvarchar(50) NULL,
    [State] nvarchar(50) NULL,
    [City] nvarchar(50) NULL,
    [County] nvarchar(50) NULL,
    [ZipCode] nvarchar(50) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [IsManual] bit NOT NULL,
    CONSTRAINT [PK_Address] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Address_Company_App_CompanyId] FOREIGN KEY ([CompanyId]) REFERENCES [Company_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CompanyProduct] (
    [Id] bigint NOT NULL IDENTITY,
    [CompanyId] bigint NOT NULL,
    [ProductId] bigint NOT NULL,
    CONSTRAINT [PK_CompanyProduct] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CompanyProduct_Company_App_CompanyId] FOREIGN KEY ([CompanyId]) REFERENCES [Company_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_CompanyProduct_InsuranceProductCatalog_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [InsuranceProductCatalog] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Contact] (
    [Id] bigint NOT NULL IDENTITY,
    [CompanyId] bigint NULL,
    [Name] nvarchar(150) NULL,
    [Suffix] nvarchar(4) NULL,
    [Title] nvarchar(50) NULL,
    [TelephoneNumber] nchar(20) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [Extension] int NULL,
    [AltTelephoneNumber] nchar(20) NULL,
    [AltTelephoneNumberCC] nvarchar(10) NULL,
    CONSTRAINT [PK_Contact] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Contact_Company_App_CompanyId] FOREIGN KEY ([CompanyId]) REFERENCES [Company_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ScreenPermissions] (
    [Id] bigint NOT NULL IDENTITY,
    [GroupId] bigint NULL,
    [ScreenID] bigint NOT NULL,
    [ClientID] bigint NOT NULL,
    [IsViewPermission] bit NOT NULL,
    [IsCreatePermission] bit NOT NULL,
    [IsEditPermission] bit NOT NULL,
    [IsDuplicatePermission] bit NOT NULL,
    [IsUploadPermission] bit NOT NULL,
    [IsDownloadPermission] bit NOT NULL,
    [IsViewSensitiveInfo] bit NOT NULL,
    [IsAccessSensitiveDoc] bit NOT NULL,
    [IsApproveReject] bit NOT NULL,
    [AdjusterId] bigint NULL,
    [IntermediaryId] bigint NULL,
    CONSTRAINT [PK_ScreenPermissions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ScreenPermissions_AppScreen_App_ScreenID] FOREIGN KEY ([ScreenID]) REFERENCES [AppScreen_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ScreenPermissions_Group_App_GroupId] FOREIGN KEY ([GroupId]) REFERENCES [Group_App] ([Id])
);
GO


CREATE TABLE [GeneratedReport] (
    [Id] bigint NOT NULL IDENTITY,
    [DefinitionId] bigint NULL,
    [CardId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NULL,
    [ProducerId] bigint NULL,
    [RunBy] bigint NOT NULL,
    [CreatedOn] datetime2 NOT NULL,
    [IsScheduled] bit NOT NULL,
    [StoredFileId] bigint NOT NULL,
    [RowCount] int NOT NULL,
    CONSTRAINT [PK_GeneratedReport] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_GeneratedReport_ReportCard_CardId] FOREIGN KEY ([CardId]) REFERENCES [ReportCard] ([Id]),
    CONSTRAINT [FK_GeneratedReport_ReportDefinition_DefinitionId] FOREIGN KEY ([DefinitionId]) REFERENCES [ReportDefinition] ([Id]) ON DELETE SET NULL,
    CONSTRAINT [FK_GeneratedReport_StoredReportFile_StoredFileId] FOREIGN KEY ([StoredFileId]) REFERENCES [StoredReportFile] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ReportSchedule] (
    [Id] bigint NOT NULL IDENTITY,
    [DefinitionId] bigint NOT NULL,
    [ScheduleType] nvarchar(20) NOT NULL,
    [Frequency] nvarchar(20) NULL,
    [ScheduledDate] date NOT NULL,
    [StartDate] date NULL,
    [EndDate] date NULL,
    [DeliveryMethod] nvarchar(20) NOT NULL,
    [Recipients] nvarchar(max) NOT NULL,
    [NextRunDate] date NOT NULL,
    [LastRunOn] datetime2 NULL,
    [Status] nvarchar(20) NOT NULL,
    CONSTRAINT [PK_ReportSchedule] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ReportSchedule_ReportDefinition_DefinitionId] FOREIGN KEY ([DefinitionId]) REFERENCES [ReportDefinition] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Address_App] (
    [Id] bigint NOT NULL,
    [IsSameAsLegal] bit NOT NULL,
    CONSTRAINT [PK_Address_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Address_App_Address_Id] FOREIGN KEY ([Id]) REFERENCES [Address] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CompanyProductJurisdiction] (
    [Id] bigint NOT NULL IDENTITY,
    [AccessId] bigint NOT NULL,
    [StateCode] nvarchar(5) NOT NULL,
    [StateName] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_CompanyProductJurisdiction] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CompanyProductJurisdiction_CompanyProduct_AccessId] FOREIGN KEY ([AccessId]) REFERENCES [CompanyProduct] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CompanyProductSubProduct] (
    [Id] bigint NOT NULL IDENTITY,
    [AccessId] bigint NOT NULL,
    [SubProductId] bigint NOT NULL,
    CONSTRAINT [PK_CompanyProductSubProduct] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CompanyProductSubProduct_CompanyProduct_AccessId] FOREIGN KEY ([AccessId]) REFERENCES [CompanyProduct] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_CompanyProductSubProduct_InsuranceSubProduct_SubProductId] FOREIGN KEY ([SubProductId]) REFERENCES [InsuranceSubProduct] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Contact_App] (
    [Id] bigint NOT NULL,
    [ContactType] nvarchar(20) NOT NULL,
    [EmailId] nvarchar(max) NULL,
    CONSTRAINT [PK_Contact_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Contact_App_Contact_Id] FOREIGN KEY ([Id]) REFERENCES [Contact] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ScreenPermissions_App] (
    [Id] bigint NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetimeoffset NULL,
    CONSTRAINT [PK_ScreenPermissions_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ScreenPermissions_App_ScreenPermissions_Id] FOREIGN KEY ([Id]) REFERENCES [ScreenPermissions] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Account] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [AccountCode] nvarchar(50) NULL,
    [Status] nvarchar(10) NULL,
    [AccountType] nvarchar(50) NULL,
    [FirstName] nvarchar(50) NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NULL,
    [DateOfBirth] date NULL,
    [Gender] nvarchar(50) NULL,
    [ProducerType] nvarchar(50) NULL,
    [Intermediary] bigint NULL,
    [ProducerId] bigint NULL,
    [LegalBusinessName] nvarchar(75) NULL,
    [DoingBusinessAs] nvarchar(50) NULL,
    [LegalEntityType] nvarchar(50) NULL,
    [DateBusinessStarted] date NULL,
    [IndustryType] nvarchar(50) NULL,
    [IsDraft] bit NULL,
    [Suffix] nvarchar(4) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Account] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Account_Intermediary_Intermediary] FOREIGN KEY ([Intermediary]) REFERENCES [Intermediary] ([Id])
);
GO


CREATE TABLE [AdditionalInsured] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [FirstName] nvarchar(50) NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NULL,
    [DateOfBirth] date NULL,
    [Relationship] nvarchar(50) NULL,
    [TelephoneNumber] nvarchar(20) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [AltTelephoneNumber] nvarchar(20) NULL,
    [AltTelephoneNumberCC] nvarchar(10) NULL,
    [Email] nvarchar(50) NULL,
    [Gender] nvarchar(50) NULL,
    [IsManual] bit NULL,
    [InsuredType] nvarchar(50) NULL,
    [Suffix] nvarchar(4) NULL,
    [DBA] nvarchar(75) NULL,
    [RecordNumber] int NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_AdditionalInsured] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AdditionalInsured_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_AdditionalInsured_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AdditionalInsured_App_AdditionalInsured_Id] FOREIGN KEY ([Id]) REFERENCES [AdditionalInsured] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AdditionalOrganisation] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [FirstName] nvarchar(50) NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NULL,
    [OrganisationName] nvarchar(75) NULL,
    [TelephoneNumber] nvarchar(50) NULL,
    [TelephoneNumberCC] nvarchar(50) NULL,
    [AlterTelephoneNumber] nvarchar(50) NULL,
    [AlterTelephoneNumberCC] nvarchar(50) NULL,
    [Email] nvarchar(50) NULL,
    [Extension] int NULL,
    [OraganisationType] nvarchar(50) NULL,
    [RecordNumber] int NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_AdditionalOrganisation] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AdditionalOrganisation_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_AdditionalOrganisation_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AdditionalOrganisation_App_AdditionalOrganisation_Id] FOREIGN KEY ([Id]) REFERENCES [AdditionalOrganisation] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Audits] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [TransactionId] nvarchar(50) NULL,
    [ActivityType] nvarchar(100) NULL,
    [RecordId] bigint NULL,
    [ActivityDescription] nvarchar(1000) NULL,
    [Module] nvarchar(50) NULL,
    [CreatedDateTime] datetime NOT NULL,
    [CreatedBy] bigint NULL,
    [AuditBin] varbinary(max) NULL,
    [TableName] nvarchar(50) NULL,
    CONSTRAINT [PK_Audits] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [BankDetail] (
    [Id] bigint NOT NULL IDENTITY,
    [PayeeId] bigint NULL,
    [BankName] nvarchar(100) NULL,
    [AccountHolderName] nvarchar(75) NULL,
    [AccountNumber] nvarchar(50) NULL,
    [AccountType] nvarchar(50) NULL,
    [ABARoutingNumber] nvarchar(9) NULL,
    [PaperChequesRoutingNo] nvarchar(9) NULL,
    [BusinessName] nvarchar(75) NULL,
    [LLCClassification] nvarchar(50) NULL,
    [Description] nvarchar(1000) NULL,
    [SSN] nvarchar(50) NULL,
    [EmployerIdentificationNumber] nvarchar(50) NULL,
    [Type1099] nvarchar(50) NULL,
    [W9FormOnFile] nvarchar(10) NOT NULL,
    [TIN] nvarchar(50) NULL,
    [W9FormIRS] nvarchar(50) NULL,
    [ReportingPreference] nvarchar(50) NULL,
    [DirectDepositAuthForm] nvarchar(50) NULL,
    [PaymentMethod] nvarchar(50) NULL,
    [Auth] nvarchar(50) NULL,
    [AdjusterId] bigint NULL,
    [RatePerHour] decimal(18,2) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_BankDetail] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [BankDetail_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [FederalTaxClassification] nvarchar(max) NULL,
    [DateW9Received] date NULL,
    CONSTRAINT [PK_BankDetail_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_BankDetail_App_BankDetail_Id] FOREIGN KEY ([Id]) REFERENCES [BankDetail] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CancellationPaymentTransaction] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [RefundAmount] decimal(18,2) NULL,
    [TransactionPaymentDate] date NULL,
    [TransactionStatus] nvarchar(50) NULL,
    [TransactionId] nvarchar(50) NULL,
    [PaymentMethod] nvarchar(50) NULL,
    [ResponseCode] nvarchar(50) NULL,
    [ResponseJSON] nvarchar(2000) NULL,
    [CreatedOn] datetime NOT NULL,
    [CoveragePremium] decimal(20,2) NULL,
    [SurplusLinesTax] decimal(20,2) NULL,
    [FirePremiumTax] decimal(20,2) NULL,
    [StampingFee] decimal(20,2) NULL,
    [PolicyFee] decimal(20,2) NULL,
    CONSTRAINT [PK_CancellationPaymentTransaction] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [CancellationPaymentTransaction_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_CancellationPaymentTransaction_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CancellationPaymentTransaction_App_CancellationPaymentTransaction_Id] FOREIGN KEY ([Id]) REFERENCES [CancellationPaymentTransaction] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Claim] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimNumber] nvarchar(50) NULL,
    [PolicyId] bigint NOT NULL,
    [RiskLocationId] bigint NULL,
    [ClientId] bigint NOT NULL,
    [Status] nvarchar(10) NOT NULL,
    [LastStepNumber] int NOT NULL,
    [IsClaimReportedByInsured] bit NOT NULL,
    [DateOfLoss] date NULL,
    [TimeOfLoss] nvarchar(20) NULL,
    [ClaimInitiationChannel] nvarchar(50) NULL,
    [ClaimType] nvarchar(50) NULL,
    [ConsequencesOfLoss] nvarchar(100) NULL,
    [InspectionRequired] bit NOT NULL,
    [CatastrophicEvent] nvarchar(50) NULL,
    [LossDescription] nvarchar(1000) NULL,
    [ClaimEstimate] nvarchar(50) NULL,
    [Comment] nvarchar(max) NULL,
    [ClaimClosureDate] date NULL,
    [AssignedTo] bigint NULL,
    [CreatedBy] bigint NULL,
    [Createdon] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Claim] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Claim_App] (
    [Id] bigint NOT NULL,
    [ReporterFirstName] nvarchar(max) NULL,
    [ReporterLastName] nvarchar(max) NULL,
    [ReporterRelationship] nvarchar(max) NULL,
    [ReporterTelephone] nvarchar(max) NULL,
    [ReporterTelephoneCC] nvarchar(max) NULL,
    [ReporterEmail] nvarchar(max) NULL,
    [MainCauseOfLoss] nvarchar(max) NULL,
    [ClaimReimbursementType] nvarchar(max) NULL,
    [ListOfDamageFirstParty] nvarchar(max) NULL,
    [PhysicalDamage] bit NULL,
    [ClaimOnlyThirdParty] bit NULL,
    [IsThirdPartyDamage] bit NOT NULL,
    [LossAddressLine1] nvarchar(max) NULL,
    [LossAddressLine2] nvarchar(max) NULL,
    [LossCountry] nvarchar(max) NULL,
    [LossState] nvarchar(max) NULL,
    [LossCity] nvarchar(max) NULL,
    [LossCounty] nvarchar(max) NULL,
    [LossZipCode] nvarchar(max) NULL,
    [LossLatitude] nvarchar(max) NULL,
    [LossLongitude] nvarchar(max) NULL,
    CONSTRAINT [PK_Claim_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Claim_App_Claim_Id] FOREIGN KEY ([Id]) REFERENCES [Claim] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Claimant] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [PartyType] nvarchar(50) NOT NULL,
    [FirstName] nvarchar(50) NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NULL,
    [Email] nvarchar(50) NULL,
    [CreatedOn] datetime NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [TelephoneNumber] nchar(20) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    CONSTRAINT [PK_Claimant] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Claimant_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [FileName] nvarchar(1000) NOT NULL,
    [DocumentFile] varbinary(max) NULL,
    [NotifyTo] bigint NULL,
    [Comment] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_ClaimDocument] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimDocument_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimImpactedCoverage] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [CauseOfLoss] nvarchar(500) NULL,
    [Coverage] bigint NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_ClaimImpactedCoverage] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimImpactedCoverage_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Payee] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NULL,
    [FirstName] nvarchar(50) NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NULL,
    [BusinessName] nvarchar(75) NULL,
    [Relationship] nvarchar(50) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [TelephoneNumber] nchar(20) NULL,
    [Email] nvarchar(50) NULL,
    [NationalId] nvarchar(50) NULL,
    [SocialSecurityNumber] nvarchar(50) NULL,
    [TINID] nvarchar(50) NULL,
    [PayeeType] nvarchar(50) NULL,
    [ClaimPayeeType] nvarchar(100) NULL,
    [PayeeCode] nvarchar(50) NULL,
    [OFACChecks] nvarchar(50) NULL,
    [BankDetailsValidation] nvarchar(50) NULL,
    [DuplicatePayeeCheck] nvarchar(50) NULL,
    [FraudCheck] nvarchar(50) NULL,
    [CertificationVerification] nvarchar(50) NULL,
    [Status] nvarchar(50) NOT NULL DEFAULT N'Draft',
    [Comments] nvarchar(500) NULL,
    [ApprovedBy] bigint NULL,
    [ApprovedOn] datetime NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Payee] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Payee_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE SET NULL
);
GO


CREATE TABLE [TempClaimParty] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [PartyType] nvarchar(80) NULL,
    [PartyCategory] nvarchar(120) NULL,
    [BusinessName] nvarchar(200) NULL,
    [TinId] nvarchar(80) NULL,
    [FirstName] nvarchar(100) NULL,
    [MiddleName] nvarchar(100) NULL,
    [LastName] nvarchar(100) NULL,
    [DateOfBirth] nvarchar(30) NULL,
    [Gender] nvarchar(40) NULL,
    [SocialSecurityNumber] nvarchar(80) NULL,
    [RelationshipWithInsured] nvarchar(120) NULL,
    [AddressLine1] nvarchar(255) NULL,
    [AddressLine2] nvarchar(255) NULL,
    [Country] nvarchar(100) NULL,
    [State] nvarchar(100) NULL,
    [City] nvarchar(100) NULL,
    [County] nvarchar(100) NULL,
    [ZipCode] nvarchar(20) NULL,
    [Latitude] nvarchar(60) NULL,
    [Longitude] nvarchar(60) NULL,
    [TelephoneNumber] nvarchar(40) NULL,
    [Extension] nvarchar(20) NULL,
    [AlternateTelephoneNumber] nvarchar(40) NULL,
    [EmailId] nvarchar(255) NULL,
    [Description] nvarchar(max) NULL,
    [ProfileImageName] nvarchar(255) NULL,
    [IdProofName] nvarchar(255) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_TempClaimParty] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TempClaimParty_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [TempClaimReport] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [ReportType] nvarchar(100) NULL,
    [ReportNumber] nvarchar(100) NULL,
    [ReportFilingDate] nvarchar(30) NULL,
    [PrecinctName] nvarchar(200) NULL,
    [CaseStatus] nvarchar(80) NULL,
    [NumberOfWitness] nvarchar(30) NULL,
    [Description] nvarchar(max) NULL,
    [NotifyDocumentUpload] bit NOT NULL,
    [NotifyToName] nvarchar(200) NULL,
    [Comment] nvarchar(max) NULL,
    [ContactFirstName] nvarchar(100) NULL,
    [ContactLastName] nvarchar(100) NULL,
    [IdentityDocument] nvarchar(100) NULL,
    [TelephoneNumber] nvarchar(40) NULL,
    [Extension] nvarchar(20) NULL,
    [AlternateTelephoneNumber] nvarchar(40) NULL,
    [EmailId] nvarchar(255) NULL,
    [ReferenceDocumentName] nvarchar(255) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_TempClaimReport] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TempClaimReport_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [TempClaimWitness] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [FirstName] nvarchar(100) NULL,
    [MiddleName] nvarchar(100) NULL,
    [LastName] nvarchar(100) NULL,
    [DateOfBirth] nvarchar(30) NULL,
    [Gender] nvarchar(40) NULL,
    [SocialSecurityNumber] nvarchar(80) NULL,
    [RelationshipWithInsured] nvarchar(120) NULL,
    [AddressLine1] nvarchar(255) NULL,
    [AddressLine2] nvarchar(255) NULL,
    [Country] nvarchar(100) NULL,
    [State] nvarchar(100) NULL,
    [City] nvarchar(100) NULL,
    [County] nvarchar(100) NULL,
    [ZipCode] nvarchar(20) NULL,
    [Latitude] nvarchar(60) NULL,
    [Longitude] nvarchar(60) NULL,
    [TelephoneNumber] nvarchar(40) NULL,
    [Extension] nvarchar(20) NULL,
    [AlternateTelephoneNumber] nvarchar(40) NULL,
    [EmailId] nvarchar(255) NULL,
    [Description] nvarchar(max) NULL,
    [ProfileImageName] nvarchar(255) NULL,
    [IdProofName] nvarchar(255) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_TempClaimWitness] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TempClaimWitness_Claim_App_ClaimId] FOREIGN KEY ([ClaimId]) REFERENCES [Claim_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Claimant_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [RelationshipWithInsured] nvarchar(max) NULL,
    [Telephone] nvarchar(max) NULL,
    [TelephoneCC] nvarchar(max) NULL,
    [AlternateTelephone] nvarchar(max) NULL,
    [AddressLine1] nvarchar(max) NULL,
    [AddressLine2] nvarchar(max) NULL,
    [Country] nvarchar(max) NULL,
    [State] nvarchar(max) NULL,
    [City] nvarchar(max) NULL,
    [County] nvarchar(max) NULL,
    [ZipCode] nvarchar(max) NULL,
    [Latitude] nvarchar(max) NULL,
    [Longitude] nvarchar(max) NULL,
    [ListOfDamages] nvarchar(max) NULL,
    CONSTRAINT [PK_Claimant_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Claimant_App_Claimant_Id] FOREIGN KEY ([Id]) REFERENCES [Claimant] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimDocument_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [ContentType] nvarchar(max) NULL,
    [FileSize] bigint NULL,
    [BlobPath] nvarchar(max) NULL,
    CONSTRAINT [PK_ClaimDocument_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimDocument_App_ClaimDocument_Id] FOREIGN KEY ([Id]) REFERENCES [ClaimDocument] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimImpactedCoverage_App] (
    [Id] bigint NOT NULL,
    [CoverageId] bigint NULL,
    [CauseOfLossId] bigint NULL,
    [AssetType] nvarchar(max) NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_ClaimImpactedCoverage_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimImpactedCoverage_App_ClaimImpactedCoverage_Id] FOREIGN KEY ([Id]) REFERENCES [ClaimImpactedCoverage] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [fk_claim_impacted_cov_col] FOREIGN KEY ([CauseOfLossId]) REFERENCES [ClaimCoverage] ([Id]),
    CONSTRAINT [fk_claim_impacted_cov_coverage] FOREIGN KEY ([CoverageId]) REFERENCES [ClaimCoverage] ([Id])
);
GO


CREATE TABLE [Payee_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_Payee_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Payee_App_Payee_Id] FOREIGN KEY ([Id]) REFERENCES [Payee] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [CommonAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [AccountId] bigint NULL,
    [IsLegalSameAsMailing] bit NOT NULL,
    [AddressType] nvarchar(50) NULL,
    [AddressLine1] nvarchar(500) NULL,
    [AddressLine2] nvarchar(500) NULL,
    [Country] nvarchar(50) NULL,
    [State] nvarchar(50) NULL,
    [City] nvarchar(50) NULL,
    [ZipCode] nvarchar(50) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [County] nvarchar(50) NULL,
    [IsActive] bit NOT NULL,
    [IsManual] bit NOT NULL,
    [GoogleAddress] nvarchar(200) NULL,
    [PolicyId] bigint NULL,
    [ClaimId] bigint NULL,
    [ClaimantId] bigint NULL,
    [AdjusterId] bigint NULL,
    [PayeeId] bigint NULL,
    [BankingDetailId] bigint NULL,
    [WitnessId] bigint NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_CommonAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CommonAddress_Payee_App_PayeeId] FOREIGN KEY ([PayeeId]) REFERENCES [Payee_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimAuthority] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [UserId] bigint NOT NULL,
    [ApprovedLOB] nvarchar(500) NOT NULL,
    [Currency] nvarchar(50) NOT NULL,
    [FeePaymentLimit] nvarchar(50) NOT NULL,
    [ExGratiaPaymentLimit] nvarchar(50) NOT NULL,
    [CreatedOn] datetime NOT NULL,
    [InsuranceType] nvarchar(50) NULL,
    [PaymentMethodRestrictions] nvarchar(50) NULL,
    [DateOfAuthorityAssignment] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_ClaimAuthority] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimAuthority_App] (
    [Id] bigint NOT NULL,
    [ReserveApprovalLimit] decimal(28,8) NOT NULL,
    [PaymentApprovalLimit] decimal(28,8) NOT NULL,
    [JurisdictionLocation] nvarchar(max) NULL,
    [IsActive] bit NOT NULL,
    [CanDenyWorksheet] bit NOT NULL,
    [Designation] nvarchar(max) NULL,
    [JurisdictionCountry] nvarchar(max) NULL,
    [JurisdictionStates] nvarchar(max) NULL,
    [ApprovedBy] bigint NULL,
    [ApprovedOn] datetime2 NULL,
    CONSTRAINT [PK_ClaimAuthority_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimAuthority_App_ClaimAuthority_Id] FOREIGN KEY ([Id]) REFERENCES [ClaimAuthority] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimLetter] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [LetterType] nvarchar(50) NULL,
    [LetterDate] date NULL,
    [SendDate] date NULL,
    [Subject] nvarchar(500) NULL,
    [RecipientRole] nvarchar(50) NULL,
    [RecipientName] nvarchar(100) NULL,
    [DeliveryMethod] nvarchar(50) NULL,
    [RecipientEmail] nvarchar(500) NULL,
    [RecipientAddress] nvarchar(1000) NULL,
    [Priority] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_ClaimLetter] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimLetter_App] (
    [Id] bigint NOT NULL,
    [LetterCode] nvarchar(20) NOT NULL,
    [LetterBody] nvarchar(max) NULL,
    [FollowUp] bit NOT NULL,
    [Status] nvarchar(20) NOT NULL DEFAULT N'Draft',
    CONSTRAINT [PK_ClaimLetter_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ClaimLetter_App_ClaimLetter_Id] FOREIGN KEY ([Id]) REFERENCES [ClaimLetter] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ClaimTaskAuditLog] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimTaskId] bigint NOT NULL,
    [ClaimId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [ActivityType] nvarchar(100) NULL,
    [Description] nvarchar(max) NULL,
    [UserId] bigint NULL,
    [CreatedOn] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ClaimTaskAuditLog] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ClaimTaskDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimTaskId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [FileName] nvarchar(500) NOT NULL,
    [ContentType] nvarchar(200) NULL,
    [FileSize] bigint NULL,
    [FileContent] varbinary(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ClaimTaskDocument] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [CommissionPaymentTransaction] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyCommissionId] bigint NOT NULL,
    [CommissionAmountDue] decimal(18,2) NOT NULL,
    [InvoiceDate] date NOT NULL,
    [DueDate] date NOT NULL,
    [TransactionPaymentDate] date NULL,
    [IsPaid] bit NULL,
    [TransactionStatus] nvarchar(50) NULL,
    [TransactionId] nvarchar(50) NULL,
    [CustomerReferenceId] nvarchar(50) NULL,
    [PaymentMethod] nvarchar(50) NULL,
    [ResponseCode] nvarchar(50) NULL,
    [ResponseJSON] nvarchar(2000) NULL,
    [CancelledOn] date NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_CommissionPaymentTransaction] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [CommissionPaymentTransaction_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [PayeeReferenceId] nvarchar(50) NULL,
    [UpdatedBy] bigint NULL,
    CONSTRAINT [PK_CommissionPaymentTransaction_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_CommissionPaymentTransaction_App_CommissionPaymentTransaction_Id] FOREIGN KEY ([Id]) REFERENCES [CommissionPaymentTransaction] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Configuration] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [ConfigurationType] nvarchar(50) NULL,
    [ConfigurationName] nvarchar(50) NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] date NULL,
    CONSTRAINT [PK_Configuration] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [ConfigurationValue] (
    [Id] bigint NOT NULL IDENTITY,
    [ConfigurationId] bigint NOT NULL,
    [ConfigurationValue] nvarchar(100) NULL,
    [Enabled] bit NOT NULL,
    [IsDefault] bit NOT NULL,
    [EffectiveFrom] date NULL,
    [EffectiveTo] date NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_ConfigurationValue] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ConfigurationValue_Configuration_ConfigurationId] FOREIGN KEY ([ConfigurationId]) REFERENCES [Configuration] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [DashboardPreference] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [UserId] bigint NOT NULL,
    [ConfigurationJson] nvarchar(max) NOT NULL,
    [UpdatedOn] datetime2 NOT NULL,
    CONSTRAINT [PK_DashboardPreference] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_DashboardPreference_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [GroupUser] (
    [GroupId] bigint NOT NULL,
    [UserId] bigint NOT NULL,
    [ClientID] bigint NOT NULL,
    CONSTRAINT [PK_GroupUser] PRIMARY KEY ([GroupId], [UserId]),
    CONSTRAINT [FK_GroupUser_Group_App_GroupId] FOREIGN KEY ([GroupId]) REFERENCES [Group_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Insured] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [CustomerId] nvarchar(max) NULL,
    [FirstName] nvarchar(max) NULL,
    [LastName] nvarchar(max) NULL,
    [AddressLine1] nvarchar(max) NULL,
    [AddressLine2] nvarchar(max) NULL,
    [Country] nvarchar(max) NULL,
    [State] nvarchar(max) NULL,
    [City] nvarchar(max) NULL,
    [County] nvarchar(max) NULL,
    [ZipCode] nvarchar(max) NULL,
    [Telephone] nvarchar(max) NULL,
    [TelephoneExt] nvarchar(max) NULL,
    [AlternateTelephone] nvarchar(max) NULL,
    [Email] nvarchar(max) NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_Insured] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [IntermediaryProducerAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [IntermediaryId] bigint NULL,
    [ProducerId] bigint NULL,
    [AddressLine1] nvarchar(500) NULL,
    [AddressLine2] nvarchar(500) NULL,
    [Country] nvarchar(50) NULL,
    [State] nvarchar(50) NULL,
    [City] nvarchar(50) NULL,
    [ZipCode] nvarchar(50) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [County] nvarchar(50) NULL,
    [IsSameAsIntermediary] bit NULL,
    [IsManual] bit NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpatedOn] datetime NULL,
    CONSTRAINT [PK_IntermediaryProducerAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_IntermediaryProducerAddress_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Note] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [NoteDisplayText] nvarchar(max) NULL,
    [AccessType] nvarchar(50) NOT NULL,
    [AccountId] bigint NULL,
    [PolicyId] bigint NULL,
    [Module] nvarchar(50) NOT NULL,
    [TotalNumberOfAttachments] int NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [CreatedFor] nvarchar(max) NULL,
    CONSTRAINT [PK_Note] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Note_Account_AccountId] FOREIGN KEY ([AccountId]) REFERENCES [Account] ([Id]) ON DELETE SET NULL
);
GO


CREATE TABLE [Note_App] (
    [Id] bigint NOT NULL,
    [NotesText] nvarchar(max) NOT NULL,
    CONSTRAINT [PK_Note_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Note_App_Note_Id] FOREIGN KEY ([Id]) REFERENCES [Note] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [NoteFile] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [NotesId] bigint NOT NULL,
    [FileName] nvarchar(max) NOT NULL,
    [FileType] nvarchar(50) NULL,
    [FileData] varbinary(max) NOT NULL,
    [Module] nvarchar(50) NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_NoteFile] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_NoteFile_Note_App_NotesId] FOREIGN KEY ([NotesId]) REFERENCES [Note_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Policy] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyNumber] nvarchar(50) NOT NULL,
    [EffectiveDate] date NULL,
    [ClientId] bigint NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [QuoteNumber] nvarchar(50) NULL,
    [IntermediaryId] bigint NULL,
    [ProducerId] bigint NULL,
    [AccountId] bigint NULL,
    [PolicyStage] nvarchar(50) NULL,
    [PolicyTerm] nvarchar(50) NULL,
    [LockSubmission] bit NOT NULL,
    [LastStep] decimal(2,1) NULL,
    [DoNotRenew] bit NULL,
    [PolicyIssuedOn] datetime NULL,
    [LockedSubmissionDate] date NULL,
    [WrittingCompany] nvarchar(50) NULL,
    [InsuranceType] nvarchar(50) NULL,
    [Country] nvarchar(50) NULL,
    [StateProvince] nvarchar(50) NULL,
    [IsSinglePolicy] bit NULL,
    [IsQuickQuote] bit NULL,
    [QuoteCreationDate] date NULL,
    [PolicyType] nvarchar(50) NULL,
    [PolicyStatus] nvarchar(50) NULL,
    [ExpiryDate] date NULL,
    [IntermediaryType] nvarchar(50) NULL,
    CONSTRAINT [PK_Policy] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Policy_Account_AccountId] FOREIGN KEY ([AccountId]) REFERENCES [Account] ([Id]),
    CONSTRAINT [FK_Policy_Client_App_ClientId] FOREIGN KEY ([ClientId]) REFERENCES [Client_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Policy_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id])
);
GO


CREATE TABLE [Policy_App] (
    [Id] bigint NOT NULL,
    [InsuredName] nvarchar(max) NULL,
    [Address] nvarchar(max) NULL,
    [Lob] nvarchar(max) NULL,
    [SubProduct] nvarchar(max) NULL,
    [Status] nvarchar(max) NOT NULL,
    [ApprovalStatus] nvarchar(50) NULL,
    CONSTRAINT [PK_Policy_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Policy_App_Policy_Id] FOREIGN KEY ([Id]) REFERENCES [Policy] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Policy_Extended] (
    [PolicyId] bigint NOT NULL,
    [PrimaryInsuredType] nvarchar(100) NULL,
    [InternalReason] nvarchar(50) NULL,
    [ExplainationOfLetter] nvarchar(1000) NULL,
    [CancellationEffectiveDate] date NULL,
    [ProrationBasis] nvarchar(50) NULL,
    [RequestedBy] nvarchar(50) NULL,
    [ReasonOfCancellation] nvarchar(500) NULL,
    [OtherReason] nvarchar(1000) NULL,
    [AdjustCommissions] bit NULL,
    [Comments] nvarchar(1000) NULL,
    [PriorPolicyId] bigint NULL,
    [RenewalOfferDate] date NULL,
    [DeclinedReason] nvarchar(100) NULL,
    [DeclinedReasonDescription] nvarchar(1000) NULL,
    [EndorsementEffectiveDate] date NULL,
    [RewriteEffectiveDate] date NULL,
    [ReasonForRewritingPolicy] nvarchar(500) NULL,
    [RewriteOtherReason] nvarchar(500) NULL,
    [IsPremiumBearingEndorsement] bit NULL,
    CONSTRAINT [PK_Policy_Extended] PRIMARY KEY ([PolicyId]),
    CONSTRAINT [FK_Policy_Extended_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Policy_Extended_Policy_App_PriorPolicyId] FOREIGN KEY ([PriorPolicyId]) REFERENCES [Policy_App] ([Id])
);
GO


CREATE TABLE [PolicyAccounts] (
    [Id] bigint NOT NULL IDENTITY,
    [AccountId] bigint NULL,
    [PolicyId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyAccounts] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyAccounts_Account_AccountId] FOREIGN KEY ([AccountId]) REFERENCES [Account] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_PolicyAccounts_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [PolicyId] bigint NOT NULL,
    [BlobPath] nvarchar(500) NULL,
    [FileName] nvarchar(500) NULL,
    [FileType] nvarchar(50) NULL,
    [BinaryFile_Temp] varbinary(max) NULL,
    [ProductDocumentId] bigint NULL,
    [TransactionType] nvarchar(100) NULL,
    [Version] nvarchar(5) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyDocument] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyDocument_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyLimitCoverage] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [DwellingAssetLimit] decimal(18,2) NULL,
    [AppurtenantStructureAsset] decimal(18,2) NULL,
    [PersonalBelongingsAsset] decimal(18,2) NULL,
    [DwellingOccupancy] decimal(18,2) NULL,
    [CalculatedPremium] decimal(18,2) NULL,
    [TIV] decimal(18,2) NULL,
    [PhysicalDamageDeductible] decimal(18,2) NULL,
    [PhysicalDamageDeductible_EX] decimal(18,2) NULL,
    [CoverageLevel] nvarchar(50) NULL,
    [CoverageLevel_EX] nvarchar(50) NULL,
    [LiabilityCoverage] nvarchar(50) NULL,
    [LiabilityCoverage_EX] nvarchar(50) NULL,
    [ExcessBlanketPL] nvarchar(50) NULL,
    [ExcessBlanketPL_EX] nvarchar(50) NULL,
    [CoveredLiabilitySIR] nvarchar(50) NULL,
    [CoveredLiabilitySIR_EX] nvarchar(50) NULL,
    [SinkholeCatastrophicGroundCollapse] nvarchar(50) NULL,
    [SinkholeCatastrophicGroundCollapse_EX] nvarchar(50) NULL,
    [Earhquake] nvarchar(50) NULL,
    [Earhquake_EX] nvarchar(50) NULL,
    [Flood] nvarchar(50) NULL,
    [Flood_EX] nvarchar(50) NULL,
    [WindHail] nvarchar(50) NULL,
    [WindHail_EX] nvarchar(50) NULL,
    [WildFire] nvarchar(50) NULL,
    [WildFire_EX] nvarchar(50) NULL,
    [ResidentWorkerNFM] nvarchar(50) NULL,
    [ResidentWorkerNFM_EX] nvarchar(50) NULL,
    [SmallScalefarmingEndorsement] nvarchar(50) NULL,
    [SmallScalefarmingEndorsement_EX] nvarchar(50) NULL,
    [LandlordEndorsement] nvarchar(50) NULL,
    [LandlordEndorsement_EX] nvarchar(50) NULL,
    [HomeOfficeEndorsement] nvarchar(50) NULL,
    [HomeOfficeEndorsement_EX] nvarchar(50) NULL,
    [PriorPolicyPeriodPremium] decimal(18,2) NULL,
    [PriorPolicyPeriodPremium_EX] decimal(18,2) NULL,
    [RateModification] decimal(18,3) NULL,
    [RateModification_EX] decimal(18,3) NULL,
    [ExcessBlanketPLValue] decimal(18,2) NULL,
    [ExcessBlanketPLValue_EX] decimal(18,2) NULL,
    [SinkholeCatastrophicGroundCollapseValue] decimal(18,2) NULL,
    [SinkholeCatastrophicGroundCollapseValue_EX] decimal(18,2) NULL,
    [EarhquakeValue] decimal(18,2) NULL,
    [EarhquakeValue_EX] decimal(18,2) NULL,
    [FloodValue] decimal(18,2) NULL,
    [FloodValue_EX] decimal(18,2) NULL,
    [WindHailValue] decimal(18,2) NULL,
    [WindHailValue_EX] decimal(18,2) NULL,
    [WildFireValue] decimal(18,2) NULL,
    [WildFireValue_EX] decimal(18,2) NULL,
    [ResidentWorkerNFMValue] decimal(18,2) NULL,
    [ResidentWorkerNFMValue_EX] decimal(18,2) NULL,
    [SmallScalefarmingEndorsementValue] decimal(18,2) NULL,
    [SmallScalefarmingEndorsementValue_EX] decimal(18,2) NULL,
    [LandlordEndorsementValue] decimal(18,2) NULL,
    [LandlordEndorsementValue_EX] decimal(18,2) NULL,
    [HomeOfficeEndorsementValue] decimal(18,2) NULL,
    [HomeOfficeEndorsementValue_EX] decimal(18,2) NULL,
    [BasePremium] decimal(18,2) NULL,
    [BasePremium_EX] decimal(18,2) NULL,
    [TotalPremiumWithFee] decimal(18,2) NULL,
    [TotalPremiumWithoutRateModification] decimal(18,2) NULL,
    CONSTRAINT [PK_PolicyLimitCoverage] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyLimitCoverage_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyMortgage] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NULL,
    [MortgageName] nvarchar(100) NULL,
    [LoanNumber] nvarchar(50) NULL,
    [MortgageServiceCompany] nvarchar(100) NULL,
    [TelephoneNumber] nvarchar(50) NULL,
    [TelephoneNumberCC] nvarchar(10) NULL,
    [Extension] nvarchar(50) NULL,
    [AltTelephoneNumber] nvarchar(50) NULL,
    [AltTelephoneNumberCC] nvarchar(10) NULL,
    [EmailId] nvarchar(50) NULL,
    [GoogleAddress] nvarchar(200) NULL,
    [AddressLine1] nvarchar(500) NULL,
    [AddressLine2] nvarchar(500) NULL,
    [Country] nvarchar(50) NULL,
    [State] nvarchar(50) NULL,
    [City] nvarchar(50) NULL,
    [ZipCode] nvarchar(50) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [County] nvarchar(50) NULL,
    [IsManual] bit NULL,
    [LenderType] nvarchar(50) NULL,
    [LoanType] nvarchar(50) NULL,
    [CoveredAsset] nvarchar(50) NULL,
    [IsNewlyAdded] bit NULL,
    [IsEdited] bit NULL,
    [IsDeleted] bit NULL,
    [RecordNumber] int NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyMortgage] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyMortgage_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPremium] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [PaymentFrequency] nvarchar(50) NOT NULL,
    [ResponsibleParty] nvarchar(50) NOT NULL,
    [NumberOfInstallments] int NOT NULL,
    [TotalInstallmentFee] decimal(18,2) NOT NULL,
    [StampingFee] decimal(18,2) NULL,
    [PolicyFees] decimal(18,2) NOT NULL,
    [IsPolicyFullyPaid] bit NOT NULL,
    [IsPaymetRequiredToBind] bit NULL,
    [FirstPaymentDate] date NULL,
    [TotalTax] decimal(18,2) NULL,
    [TotalPremiumWithoutInstallmentFee] decimal(18,2) NOT NULL,
    [TotalPremiumWithInstallmentFee] decimal(18,2) NOT NULL,
    [ModeOfPaymentToUse] nvarchar(20) NULL,
    [IsCancelled] bit NULL,
    [CancelledOn] date NULL,
    [TotalCoveragePremium] decimal(18,2) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyPremium] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyPremium_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyProduct] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [ProductId] bigint NULL,
    [SubProductId] bigint NULL,
    [State] nvarchar(50) NULL,
    CONSTRAINT [PK_PolicyProduct] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyProduct_InsuranceProductCatalog_ProductId] FOREIGN KEY ([ProductId]) REFERENCES [InsuranceProductCatalog] ([Id]),
    CONSTRAINT [FK_PolicyProduct_InsuranceSubProduct_SubProductId] FOREIGN KEY ([SubProductId]) REFERENCES [InsuranceSubProduct] ([Id]),
    CONSTRAINT [FK_PolicyProduct_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyRiskInformation] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] nvarchar(50) NOT NULL,
    [PolicyId] bigint NOT NULL,
    [BuildingFloodElevation] nvarchar(50) NULL,
    [BuildingType] nvarchar(50) NULL,
    [BuildingDecription] nvarchar(1000) NULL,
    [HexZoneLowerResolution] nvarchar(50) NULL,
    [HexZoneHigerResolution] nvarchar(50) NULL,
    [FloodZone] nvarchar(50) NULL,
    [ConstructionType] nvarchar(50) NULL,
    [NumberOfStories] nvarchar(50) NULL,
    [SquareFootage] nvarchar(50) NULL,
    [RoofYear] int NULL,
    [RoofShape] nvarchar(50) NULL,
    [RoofCovering] nvarchar(50) NULL,
    [PresenceOfBasement] nvarchar(50) NULL,
    [Status] nvarchar(50) NULL,
    [StatusTimeStamp] datetime NULL,
    [ApprovalCounter] int NULL,
    [ApprovalExpirationDate] date NULL,
    [WritingCompany] nvarchar(500) NULL,
    [YearBuilt] int NULL,
    [NotApprovedCounter] int NOT NULL,
    [ResidenceType] nvarchar(100) NULL,
    [RoofAge] int NULL,
    [RoofArchitectureType] nvarchar(100) NULL,
    [FoundationType] nvarchar(100) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyRiskInformation] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyRiskInformation_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyTransactions] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyNumber] nvarchar(50) NOT NULL,
    [EffectiveDate] date NULL,
    [ExpirationDate] date NULL,
    [TransactionType] nvarchar(50) NULL,
    [TransactionEffectiveDate] date NULL,
    [Status] nvarchar(50) NULL,
    [MainPolicyId] bigint NOT NULL,
    [RedirectionPolicyId] bigint NULL,
    [IsShowInTimeline] bit NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyTransactions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyTransactions_PolicyTransactionType_TransactionType] FOREIGN KEY ([TransactionType]) REFERENCES [PolicyTransactionType] ([Code]),
    CONSTRAINT [FK_PolicyTransactions_Policy_App_MainPolicyId] FOREIGN KEY ([MainPolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_PolicyTransactions_Policy_App_RedirectionPolicyId] FOREIGN KEY ([RedirectionPolicyId]) REFERENCES [Policy_App] ([Id])
);
GO


CREATE TABLE [QuoteDocument] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [SubmissionId] nvarchar(20) NOT NULL,
    [PolicyId] bigint NULL,
    [BlobPath] nvarchar(max) NULL,
    [FileName] nvarchar(max) NULL,
    [FileType] nvarchar(max) NULL,
    [BinaryFileTemp] varbinary(max) NULL,
    [ProductDocumentId] bigint NULL,
    [TransactionType] nvarchar(max) NULL,
    [Version] nvarchar(max) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_QuoteDocument] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_QuoteDocument_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]),
    CONSTRAINT [FK_QuoteDocument_Submission_SubmissionId] FOREIGN KEY ([SubmissionId]) REFERENCES [Submission] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [RiskAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [PolicyId] bigint NOT NULL,
    [AddressType] nvarchar(50) NULL,
    [AddressLine1] nvarchar(500) NULL,
    [AddressLine2] nvarchar(500) NULL,
    [Country] nvarchar(50) NULL,
    [State] nvarchar(50) NULL,
    [City] nvarchar(50) NULL,
    [ZipCode] nvarchar(50) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [County] nvarchar(50) NULL,
    [IsActive] bit NULL,
    [IsManual] bit NULL,
    [GoogleAddress] nvarchar(200) NULL,
    [LocationNumber] int NULL,
    [IsAddedFromAccount] bit NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_RiskAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_RiskAddress_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [RiskLocation] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [PropertyLocation] nvarchar(max) NULL,
    [Latitude] nvarchar(max) NULL,
    [Longitude] nvarchar(max) NULL,
    [OccupancyType] nvarchar(max) NULL,
    [ConstructionType] nvarchar(max) NULL,
    [AgeOfProperty] nvarchar(max) NULL,
    [LengthOfOccupancy] nvarchar(max) NULL,
    [RoofType] nvarchar(max) NULL,
    [FireProtectionClass] nvarchar(max) NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_RiskLocation] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_RiskLocation_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id])
);
GO


CREATE TABLE [Policy_Extended_App] (
    [PolicyId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_Policy_Extended_App] PRIMARY KEY ([PolicyId]),
    CONSTRAINT [FK_Policy_Extended_App_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Policy_Extended_App_Policy_Extended_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_Extended] ([PolicyId]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyAccounts_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyAccounts_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyAccounts_App_PolicyAccounts_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyAccounts] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyLimitCoverage_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_PolicyLimitCoverage_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyLimitCoverage_App_PolicyLimitCoverage_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyLimitCoverage] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyMortgage_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyMortgage_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyMortgage_App_PolicyMortgage_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyMortgage] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPremium_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyPremium_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyPremium_App_PolicyPremium_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyPremium] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyProduct_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyProduct_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyProduct_App_PolicyProduct_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyProduct] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyTransactions_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyTransactions_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyTransactions_App_PolicyTransactions_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyTransactions] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyRiskInformation_App] (
    [Id] bigint NOT NULL,
    [RiskAddressId] bigint NULL,
    CONSTRAINT [PK_PolicyRiskInformation_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyRiskInformation_App_PolicyRiskInformation_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyRiskInformation] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_PolicyRiskInformation_App_RiskAddress_RiskAddressId] FOREIGN KEY ([RiskAddressId]) REFERENCES [RiskAddress] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPaymentTransaction] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyPremiumId] bigint NOT NULL,
    [AmountDue] decimal(18,2) NOT NULL,
    [InvoiceDate] date NOT NULL,
    [DueDate] date NOT NULL,
    [TransactionPaymentDate] date NULL,
    [IsPaid] bit NULL,
    [TransactionStatus] nvarchar(50) NULL,
    [TransactionId] nvarchar(50) NULL,
    [CustomerReferenceId] nvarchar(50) NULL,
    [PaymentMethod] nvarchar(50) NULL,
    [ResponseCode] nvarchar(50) NULL,
    [ResponseJSON] nvarchar(2000) NULL,
    [CancelledOn] date NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_PolicyPaymentTransaction] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyPaymentTransaction_PolicyPremium_App_PolicyPremiumId] FOREIGN KEY ([PolicyPremiumId]) REFERENCES [PolicyPremium_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPaymentTransaction_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [TranzpayLastCheckedOn] datetime2 NULL,
    [TranzpayCallbackReceivedOn] datetime2 NULL,
    [TranzpayVerificationAttempts] int NOT NULL,
    [UpdatedBy] bigint NULL,
    CONSTRAINT [PK_PolicyPaymentTransaction_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyPaymentTransaction_App_PolicyPaymentTransaction_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyPaymentTransaction] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPaymentTransaction_Extended] (
    [PolicyPaymentTransactionId] bigint NOT NULL,
    [SurplusLinePremiumTax] decimal(18,2) NULL,
    [SurplusLineTaxPercentile] decimal(18,2) NULL,
    [SurplusLineTaxInstallmentAmount] decimal(18,2) NOT NULL,
    [FirePremiumTax] decimal(18,2) NULL,
    [FirePremiumTaxPercentile] decimal(18,2) NULL,
    [FirePremiumTaxInstallmentAmount] decimal(18,2) NOT NULL,
    [CoveragePremium] decimal(18,2) NOT NULL,
    [TotalInstalmentTaxes] decimal(18,2) NULL,
    [InstallmentFee] decimal(18,2) NOT NULL,
    CONSTRAINT [PK_PolicyPaymentTransaction_Extended] PRIMARY KEY ([PolicyPaymentTransactionId]),
    CONSTRAINT [FK_PolicyPaymentTransaction_Extended_PolicyPaymentTransaction_App_PolicyPaymentTransactionId] FOREIGN KEY ([PolicyPaymentTransactionId]) REFERENCES [PolicyPaymentTransaction_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyPaymentTransaction_Extended_App] (
    [PolicyPaymentTransactionId] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_PolicyPaymentTransaction_Extended_App] PRIMARY KEY ([PolicyPaymentTransactionId]),
    CONSTRAINT [FK_PolicyPaymentTransaction_Extended_App_PolicyPaymentTransaction_App_PolicyPaymentTransactionId] FOREIGN KEY ([PolicyPaymentTransactionId]) REFERENCES [PolicyPaymentTransaction_App] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_PolicyPaymentTransaction_Extended_App_PolicyPaymentTransaction_Extended_PolicyPaymentTransactionId] FOREIGN KEY ([PolicyPaymentTransactionId]) REFERENCES [PolicyPaymentTransaction_Extended] ([PolicyPaymentTransactionId]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyCommission] (
    [Id] bigint NOT NULL IDENTITY,
    [PolicyId] bigint NOT NULL,
    [IntermediaryId] bigint NOT NULL,
    [ProducerId] bigint NULL,
    [ComissionPercentage] decimal(18,2) NULL,
    [InstallmentCommission] decimal(18,2) NULL,
    [AnnualCommission] decimal(18,2) NULL,
    [TotalCoveragePremium] decimal(18,2) NULL,
    [IsCancelled] bit NULL,
    [CancelledOn] date NULL,
    [PaymentFrequency] nvarchar(50) NOT NULL,
    [NumberOfInstallments] int NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_PolicyCommission] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyCommission_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_PolicyCommission_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PolicyCommission_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [CreatedBy] bigint NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_PolicyCommission_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PolicyCommission_App_PolicyCommission_Id] FOREIGN KEY ([Id]) REFERENCES [PolicyCommission] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Producer] (
    [Id] bigint NOT NULL IDENTITY,
    [IntermediaryId] bigint NOT NULL,
    [ProducerCode] nvarchar(10) NOT NULL,
    [Status] nvarchar(10) NOT NULL,
    [StatusToggle] bit NULL,
    [FirstName] nvarchar(50) NOT NULL,
    [MiddleName] nvarchar(50) NULL,
    [LastName] nvarchar(50) NOT NULL,
    [PCLicenseRequirement] nvarchar(10) NULL,
    [Country] nvarchar(50) NULL,
    [ResidentialState] nvarchar(50) NULL,
    [PLLicense] nvarchar(10) NULL,
    [CLLicense] nvarchar(10) NULL,
    [PLCLCombinedLicense] nvarchar(10) NULL,
    [TelephoneNumberCC] nvarchar(10) NOT NULL,
    [TelephoneNumber] nchar(20) NOT NULL,
    [AltTelephoneNumberCC] nvarchar(10) NULL,
    [AltTelephoneNumber] nchar(20) NULL,
    [Email] varchar(50) NULL,
    [IsManager] bit NULL,
    [ManagerId] bigint NULL,
    [Extension] int NULL,
    [Suffix] nvarchar(4) NULL,
    [Gender] nvarchar(50) NULL,
    [PersonalBio] nvarchar(1000) NULL,
    [DateOfBirth] date NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    [OsUserId] bigint NOT NULL,
    CONSTRAINT [PK_Producer] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Producer_Intermediary_IntermediaryId] FOREIGN KEY ([IntermediaryId]) REFERENCES [Intermediary] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Producer_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    CONSTRAINT [PK_Producer_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Producer_App_Producer_Id] FOREIGN KEY ([Id]) REFERENCES [Producer] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ProducerAddress] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [ProducerId] bigint NOT NULL,
    [AddressLine1] nvarchar(250) NULL,
    [AddressLine2] nvarchar(250) NULL,
    [Country] nvarchar(100) NULL,
    [State] nvarchar(100) NULL,
    [City] nvarchar(100) NULL,
    [County] nvarchar(100) NULL,
    [ZipCode] nvarchar(30) NULL,
    [Latitude] nvarchar(50) NULL,
    [Longitude] nvarchar(50) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_ProducerAddress] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ProducerAddress_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [ProducerNrState] (
    [Id] bigint NOT NULL IDENTITY,
    [ClientId] bigint NOT NULL,
    [ProducerId] bigint NOT NULL,
    [State] nvarchar(100) NOT NULL,
    [LicenseNumber] nvarchar(100) NULL,
    [PcLicensingRequirement] nvarchar(20) NULL,
    [PlclCombinedLicense] nvarchar(10) NULL,
    [PlLicense] nvarchar(10) NULL,
    [ClLicense] nvarchar(10) NULL,
    [IsAvailableInSearch] bit NOT NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime2 NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime2 NULL,
    CONSTRAINT [PK_ProducerNrState] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ProducerNrState_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [User_App] (
    [Id] bigint NOT NULL,
    [PasswordHash] nvarchar(100) NOT NULL,
    [IsActive] bit NOT NULL,
    [ProducerId] bigint NULL,
    [LastLoginOn] datetime2 NULL,
    [PasswordUpdatedOn] datetime2 NULL,
    [OfficeLocation] nvarchar(max) NULL,
    [AddressLine1] nvarchar(max) NULL,
    [AddressLine2] nvarchar(max) NULL,
    [CountryCode] nvarchar(max) NULL,
    [StateCode] nvarchar(max) NULL,
    [City] nvarchar(max) NULL,
    [County] nvarchar(max) NULL,
    [ZipCode] nvarchar(max) NULL,
    [Latitude] decimal(28,8) NULL,
    [Longitude] decimal(28,8) NULL,
    CONSTRAINT [PK_User_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_User_App_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]),
    CONSTRAINT [FK_User_App_User_Id] FOREIGN KEY ([Id]) REFERENCES [User] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Task] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NULL,
    [ClientId] bigint NOT NULL,
    [TaskCode] nvarchar(50) NOT NULL,
    [TaskType] nvarchar(100) NULL,
    [TaskHeading] nvarchar(100) NULL,
    [TaskDescription] nvarchar(1000) NULL,
    [Status] nvarchar(50) NOT NULL DEFAULT N'New',
    [TaskPriority] nvarchar(50) NULL,
    [TaskDueDate] date NULL,
    [CompletionDate] date NULL,
    [FollowUpdate] date NULL,
    [AssignedTo] bigint NULL,
    [Comments] nvarchar(1000) NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Task] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Task_User_App_AssignedTo] FOREIGN KEY ([AssignedTo]) REFERENCES [User_App] ([Id]) ON DELETE SET NULL
);
GO


CREATE TABLE [UserPasswordReset] (
    [Id] bigint NOT NULL IDENTITY,
    [UserId] bigint NOT NULL,
    [Username] nvarchar(500) NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_UserPasswordReset] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_UserPasswordReset_User_App_UserId] FOREIGN KEY ([UserId]) REFERENCES [User_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Worksheet] (
    [Id] bigint NOT NULL IDENTITY,
    [ClaimId] bigint NOT NULL,
    [Status] nvarchar(50) NOT NULL,
    [CloseManually] bit NOT NULL,
    [ApprovedBy] bigint NULL,
    [EscalatedTo] bigint NULL,
    [CreatedBy] bigint NULL,
    [CreatedOn] datetime NOT NULL,
    [Updatedby] bigint NULL,
    [UpdatedOn] datetime NULL,
    CONSTRAINT [PK_Worksheet] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Worksheet_User_App_ApprovedBy] FOREIGN KEY ([ApprovedBy]) REFERENCES [User_App] ([Id]),
    CONSTRAINT [FK_Worksheet_User_App_CreatedBy] FOREIGN KEY ([CreatedBy]) REFERENCES [User_App] ([Id]),
    CONSTRAINT [FK_Worksheet_User_App_EscalatedTo] FOREIGN KEY ([EscalatedTo]) REFERENCES [User_App] ([Id]),
    CONSTRAINT [FK_Worksheet_User_App_Updatedby] FOREIGN KEY ([Updatedby]) REFERENCES [User_App] ([Id])
);
GO


CREATE TABLE [UserPasswordReset_App] (
    [Id] bigint NOT NULL,
    [CodeHash] nvarchar(64) NOT NULL,
    [IsOnboarding] bit NOT NULL,
    CONSTRAINT [PK_UserPasswordReset_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_UserPasswordReset_App_UserPasswordReset_Id] FOREIGN KEY ([Id]) REFERENCES [UserPasswordReset] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Worksheet_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [WsNumber] nvarchar(30) NOT NULL,
    [Comments] nvarchar(max) NULL,
    CONSTRAINT [PK_Worksheet_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Worksheet_App_Worksheet_Id] FOREIGN KEY ([Id]) REFERENCES [Worksheet] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [WorksheetPayment] (
    [Id] bigint NOT NULL IDENTITY,
    [WorksheetId] bigint NOT NULL,
    [PayeeType] nvarchar(100) NULL,
    [PaymentAmount] decimal(18,2) NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_WorksheetPayment] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_WorksheetPayment_Worksheet_App_WorksheetId] FOREIGN KEY ([WorksheetId]) REFERENCES [Worksheet_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [WorksheetReserve] (
    [Id] bigint NOT NULL IDENTITY,
    [WorksheetId] bigint NOT NULL,
    [CauseOfLossCode] nvarchar(50) NULL,
    [CauseOfLossLimit] decimal(18,2) NULL,
    [SupersedingLimit] decimal(18,2) NULL,
    [ReserveAmount] decimal(18,2) NOT NULL,
    [CreatedBy] bigint NOT NULL,
    [CreatedOn] datetime NOT NULL,
    CONSTRAINT [PK_WorksheetReserve] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_WorksheetReserve_Worksheet_App_WorksheetId] FOREIGN KEY ([WorksheetId]) REFERENCES [Worksheet_App] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [WorksheetPayment_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [Coverage] nvarchar(max) NULL,
    [CauseOfLossDescription] nvarchar(max) NULL,
    [PayeeName] nvarchar(max) NULL,
    [LiabilityClaim] nvarchar(max) NULL,
    CONSTRAINT [PK_WorksheetPayment_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_WorksheetPayment_App_WorksheetPayment_Id] FOREIGN KEY ([Id]) REFERENCES [WorksheetPayment] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [WorksheetReserve_App] (
    [Id] bigint NOT NULL,
    [ClientId] bigint NOT NULL,
    [Coverage] nvarchar(max) NULL,
    [CoverageLimit] decimal(28,8) NULL,
    [CauseOfLossDescription] nvarchar(max) NULL,
    [LiabilityClaimDescription] nvarchar(max) NULL,
    [LiabilityClaimCode] nvarchar(max) NULL,
    [LiabilityLimit] decimal(28,8) NULL,
    CONSTRAINT [PK_WorksheetReserve_App] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_WorksheetReserve_App_WorksheetReserve_Id] FOREIGN KEY ([Id]) REFERENCES [WorksheetReserve] ([Id]) ON DELETE CASCADE
);
GO


CREATE INDEX [IX_Account_Intermediary] ON [Account] ([Intermediary]);
GO


CREATE INDEX [IX_Account_ProducerId] ON [Account] ([ProducerId]);
GO


CREATE INDEX [IX_AdditionalInsured_PolicyId] ON [AdditionalInsured] ([PolicyId]);
GO


CREATE INDEX [IX_AdditionalOrganisation_PolicyId] ON [AdditionalOrganisation] ([PolicyId]);
GO


CREATE UNIQUE INDEX [IX_Address_CompanyId_AddressType] ON [Address] ([CompanyId], [AddressType]) WHERE [CompanyId] IS NOT NULL;
GO


CREATE INDEX [IX_AdjusterLicense_AdjusterId] ON [AdjusterLicense] ([AdjusterId]);
GO


CREATE INDEX [IX_AppScreen_ModuleId] ON [AppScreen] ([ModuleId]);
GO


CREATE INDEX [IX_Audits_TransactionId] ON [Audits] ([TransactionId]);
GO


CREATE INDEX [IX_BankDetail_PayeeId] ON [BankDetail] ([PayeeId]);
GO


CREATE INDEX [IX_CancellationPaymentTransaction_PolicyId] ON [CancellationPaymentTransaction] ([PolicyId]);
GO


CREATE UNIQUE INDEX [IX_CauseOfLoss_Name] ON [CauseOfLoss] ([Name]);
GO


CREATE INDEX [IX_CauseOfLossDescription_ClaimCoverageId] ON [CauseOfLossDescription] ([ClaimCoverageId]);
GO


CREATE INDEX [IX_CauseOfLossGroup_ClaimCoverageId] ON [CauseOfLossGroup] ([ClaimCoverageId]);
GO


CREATE INDEX [IX_CauseOfLossGroupDescription_CauseOfLossDescriptionId] ON [CauseOfLossGroupDescription] ([CauseOfLossDescriptionId]);
GO


CREATE INDEX [IX_CauseOfLossGroupDescription_CauseOfLossGroupId] ON [CauseOfLossGroupDescription] ([CauseOfLossGroupId]);
GO


CREATE INDEX [IX_Claim_AssignedTo] ON [Claim] ([AssignedTo]);
GO


CREATE INDEX [IX_Claim_PolicyId] ON [Claim] ([PolicyId]);
GO


CREATE INDEX [IX_Claimant_ClaimId] ON [Claimant] ([ClaimId]);
GO


CREATE INDEX [IX_ClaimAuthority_UserId] ON [ClaimAuthority] ([UserId]);
GO


CREATE INDEX [IX_ClaimCoverageLimit_ClaimCoverageId] ON [ClaimCoverageLimit] ([ClaimCoverageId]);
GO


CREATE INDEX [IX_ClaimDocument_ClaimId] ON [ClaimDocument] ([ClaimId]);
GO


CREATE INDEX [IX_ClaimImpactedCoverage_ClaimId] ON [ClaimImpactedCoverage] ([ClaimId]);
GO


CREATE INDEX [IX_ClaimImpactedCoverage_App_CauseOfLossId] ON [ClaimImpactedCoverage_App] ([CauseOfLossId]);
GO


CREATE INDEX [IX_ClaimImpactedCoverage_App_CoverageId] ON [ClaimImpactedCoverage_App] ([CoverageId]);
GO


CREATE UNIQUE INDEX [IX_ClaimInitiationChannel_Name] ON [ClaimInitiationChannel] ([Name]);
GO


CREATE INDEX [IX_ClaimLetter_CreatedBy] ON [ClaimLetter] ([CreatedBy]);
GO


CREATE INDEX [IX_ClaimLetter_UpdatedBy] ON [ClaimLetter] ([UpdatedBy]);
GO


CREATE INDEX [IX_ClaimTaskAuditLog_ClaimTaskId] ON [ClaimTaskAuditLog] ([ClaimTaskId]);
GO


CREATE INDEX [IX_ClaimTaskAuditLog_UserId] ON [ClaimTaskAuditLog] ([UserId]);
GO


CREATE INDEX [IX_ClaimTaskDocument_ClaimTaskId] ON [ClaimTaskDocument] ([ClaimTaskId]);
GO


CREATE UNIQUE INDEX [IX_ClientAddress_ClientId_AddressType] ON [ClientAddress] ([ClientId], [AddressType]);
GO


CREATE UNIQUE INDEX [IX_ClientContact_ClientId_ContactType_SortOrder] ON [ClientContact] ([ClientId], [ContactType], [SortOrder]);
GO


CREATE INDEX [IX_ClientOffice_ClientId] ON [ClientOffice] ([ClientId]);
GO


CREATE INDEX [IX_ClientOfficeContact_OfficeId] ON [ClientOfficeContact] ([OfficeId]);
GO


CREATE INDEX [IX_CommissionPaymentTransaction_PolicyCommissionId] ON [CommissionPaymentTransaction] ([PolicyCommissionId]);
GO


CREATE INDEX [IX_CommonAddress_PayeeId] ON [CommonAddress] ([PayeeId]);
GO


CREATE UNIQUE INDEX [IX_Company_ClientId_CompanyCode] ON [Company] ([ClientId], [CompanyCode]);
GO


CREATE UNIQUE INDEX [IX_CompanyProduct_CompanyId_ProductId] ON [CompanyProduct] ([CompanyId], [ProductId]);
GO


CREATE INDEX [IX_CompanyProduct_ProductId] ON [CompanyProduct] ([ProductId]);
GO


CREATE UNIQUE INDEX [IX_CompanyProductJurisdiction_AccessId_StateCode] ON [CompanyProductJurisdiction] ([AccessId], [StateCode]);
GO


CREATE UNIQUE INDEX [IX_CompanyProductSubProduct_AccessId_SubProductId] ON [CompanyProductSubProduct] ([AccessId], [SubProductId]);
GO


CREATE INDEX [IX_CompanyProductSubProduct_SubProductId] ON [CompanyProductSubProduct] ([SubProductId]);
GO


CREATE INDEX [IX_Configuration_UpdatedBy] ON [Configuration] ([UpdatedBy]);
GO


CREATE INDEX [IX_ConfigurationValue_ConfigurationId] ON [ConfigurationValue] ([ConfigurationId]);
GO


CREATE UNIQUE INDEX [IX_ConsequenceOfLoss_Name] ON [ConsequenceOfLoss] ([Name]);
GO


CREATE UNIQUE INDEX [IX_DashboardPreference_ClientId_UserId] ON [DashboardPreference] ([ClientId], [UserId]);
GO


CREATE INDEX [IX_DashboardPreference_UserId] ON [DashboardPreference] ([UserId]);
GO


CREATE INDEX [IX_GeneratedReport_CardId] ON [GeneratedReport] ([CardId]);
GO


CREATE INDEX [IX_GeneratedReport_ClientId_CardId_CreatedOn] ON [GeneratedReport] ([ClientId], [CardId], [CreatedOn]);
GO


CREATE INDEX [IX_GeneratedReport_DefinitionId] ON [GeneratedReport] ([DefinitionId]);
GO


CREATE INDEX [IX_GeneratedReport_StoredFileId] ON [GeneratedReport] ([StoredFileId]);
GO


CREATE UNIQUE INDEX [IX_Group_ClientID_GroupCode] ON [Group] ([ClientID], [GroupCode]);
GO


CREATE UNIQUE INDEX [IX_GroupUser_GroupId_UserId] ON [GroupUser] ([GroupId], [UserId]);
GO


CREATE INDEX [IX_GroupUser_UserId] ON [GroupUser] ([UserId]);
GO


CREATE UNIQUE INDEX [IX_ImpactedAsset_Name] ON [ImpactedAsset] ([Name]);
GO


CREATE UNIQUE INDEX [IX_InsuranceProductCatalog_ProductName_Category] ON [InsuranceProductCatalog] ([ProductName], [Category]);
GO


CREATE INDEX [IX_InsuranceSubProduct_ProductId] ON [InsuranceSubProduct] ([ProductId]);
GO


CREATE UNIQUE INDEX [IX_Insured_PolicyId] ON [Insured] ([PolicyId]);
GO


CREATE UNIQUE INDEX [IX_Intermediary_ClientId_IntermediaryCode] ON [Intermediary] ([ClientId], [IntermediaryCode]);
GO


CREATE UNIQUE INDEX [IX_IntermediaryAddress_ClientId_IntermediaryId] ON [IntermediaryAddress] ([ClientId], [IntermediaryId]);
GO


CREATE INDEX [IX_IntermediaryAddress_IntermediaryId] ON [IntermediaryAddress] ([IntermediaryId]);
GO


CREATE INDEX [IX_IntermediaryCommission_IntermediaryId] ON [IntermediaryCommission] ([IntermediaryId]);
GO


CREATE INDEX [IX_IntermediaryCommission_ProductId] ON [IntermediaryCommission] ([ProductId]);
GO


CREATE INDEX [IX_IntermediaryCommission_SubProductId] ON [IntermediaryCommission] ([SubProductId]);
GO


CREATE INDEX [IX_IntermediaryContact_IntermediaryId] ON [IntermediaryContact] ([IntermediaryId]);
GO


CREATE UNIQUE INDEX [IX_IntermediaryNonResidentState_ClientId_IntermediaryId_State] ON [IntermediaryNonResidentState] ([ClientId], [IntermediaryId], [State]);
GO


CREATE INDEX [IX_IntermediaryNonResidentState_IntermediaryId] ON [IntermediaryNonResidentState] ([IntermediaryId]);
GO


CREATE INDEX [IX_IntermediaryProducerAddress_IntermediaryId] ON [IntermediaryProducerAddress] ([IntermediaryId]);
GO


CREATE INDEX [IX_IntermediaryProducerAddress_ProducerId] ON [IntermediaryProducerAddress] ([ProducerId]);
GO


CREATE UNIQUE INDEX [IX_IntermediaryScreenPermission_IntermediaryId_ScreenId_ClientId] ON [IntermediaryScreenPermission] ([IntermediaryId], [ScreenId], [ClientId]);
GO


CREATE INDEX [IX_IntermediaryScreenPermission_ScreenId] ON [IntermediaryScreenPermission] ([ScreenId]);
GO


CREATE INDEX [IX_Note_AccountId] ON [Note] ([AccountId]);
GO


CREATE INDEX [IX_Note_PolicyId] ON [Note] ([PolicyId]);
GO


CREATE INDEX [IX_NoteFile_NotesId] ON [NoteFile] ([NotesId]);
GO


CREATE INDEX [IX_Payee_ClaimId] ON [Payee] ([ClaimId]);
GO


CREATE INDEX [IX_Policy_AccountId] ON [Policy] ([AccountId]);
GO


CREATE INDEX [IX_Policy_ClientId] ON [Policy] ([ClientId]);
GO


CREATE INDEX [IX_Policy_CreatedBy] ON [Policy] ([CreatedBy]);
GO


CREATE INDEX [IX_Policy_IntermediaryId] ON [Policy] ([IntermediaryId]);
GO


CREATE INDEX [IX_Policy_PolicyNumber_ClientId] ON [Policy] ([PolicyNumber], [ClientId]);
GO


CREATE INDEX [IX_Policy_ProducerId] ON [Policy] ([ProducerId]);
GO


CREATE INDEX [IX_Policy_UpdatedBy] ON [Policy] ([UpdatedBy]);
GO


CREATE INDEX [IX_Policy_Extended_PriorPolicyId] ON [Policy_Extended] ([PriorPolicyId]);
GO


CREATE INDEX [IX_PolicyAccounts_AccountId] ON [PolicyAccounts] ([AccountId]);
GO


CREATE INDEX [IX_PolicyAccounts_PolicyId] ON [PolicyAccounts] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyCommission_IntermediaryId] ON [PolicyCommission] ([IntermediaryId]);
GO


CREATE INDEX [IX_PolicyCommission_PolicyId] ON [PolicyCommission] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyCommission_ProducerId] ON [PolicyCommission] ([ProducerId]);
GO


CREATE INDEX [IX_PolicyDocument_PolicyId] ON [PolicyDocument] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyLimitCoverage_PolicyId] ON [PolicyLimitCoverage] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyMortgage_PolicyId] ON [PolicyMortgage] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyNoticeUpload_PolicyId_NoticeKind] ON [PolicyNoticeUpload] ([PolicyId], [NoticeKind]);
GO


CREATE INDEX [IX_PolicyPaymentTransaction_PolicyPremiumId] ON [PolicyPaymentTransaction] ([PolicyPremiumId]);
GO


CREATE UNIQUE INDEX [IX_PolicyPremium_PolicyId] ON [PolicyPremium] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyProduct_PolicyId] ON [PolicyProduct] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyProduct_ProductId] ON [PolicyProduct] ([ProductId]);
GO


CREATE INDEX [IX_PolicyProduct_SubProductId] ON [PolicyProduct] ([SubProductId]);
GO


CREATE INDEX [IX_PolicyRiskInformation_PolicyId] ON [PolicyRiskInformation] ([PolicyId]);
GO


CREATE INDEX [IX_PolicyRiskInformation_App_RiskAddressId] ON [PolicyRiskInformation_App] ([RiskAddressId]);
GO


CREATE INDEX [IX_PolicyTransactions_MainPolicyId] ON [PolicyTransactions] ([MainPolicyId]);
GO


CREATE INDEX [IX_PolicyTransactions_RedirectionPolicyId] ON [PolicyTransactions] ([RedirectionPolicyId]);
GO


CREATE INDEX [IX_PolicyTransactions_TransactionType] ON [PolicyTransactions] ([TransactionType]);
GO


CREATE INDEX [IX_Producer_IntermediaryId] ON [Producer] ([IntermediaryId]);
GO


CREATE INDEX [IX_Producer_ManagerId] ON [Producer] ([ManagerId]);
GO


CREATE UNIQUE INDEX [IX_ProducerAddress_ClientId_ProducerId] ON [ProducerAddress] ([ClientId], [ProducerId]);
GO


CREATE INDEX [IX_ProducerAddress_ProducerId] ON [ProducerAddress] ([ProducerId]);
GO


CREATE UNIQUE INDEX [IX_ProducerNrState_ClientId_ProducerId_State] ON [ProducerNrState] ([ClientId], [ProducerId], [State]);
GO


CREATE INDEX [IX_ProducerNrState_ProducerId] ON [ProducerNrState] ([ProducerId]);
GO


CREATE INDEX [IX_QuoteDocument_PolicyId] ON [QuoteDocument] ([PolicyId]);
GO


CREATE INDEX [IX_QuoteDocument_SubmissionId] ON [QuoteDocument] ([SubmissionId]);
GO


CREATE INDEX [IX_ReportCard_ItemId] ON [ReportCard] ([ItemId]);
GO


CREATE UNIQUE INDEX [IX_ReportCard_ReportCode] ON [ReportCard] ([ReportCode]);
GO


CREATE INDEX [IX_ReportDefinition_CardId] ON [ReportDefinition] ([CardId]);
GO


CREATE INDEX [IX_ReportDefinition_ClientId_CardId_Status] ON [ReportDefinition] ([ClientId], [CardId], [Status]);
GO


CREATE INDEX [IX_ReportFile_ClientId_ItemId_ReportingPeriod] ON [ReportFile] ([ClientId], [ItemId], [ReportingPeriod]);
GO


CREATE INDEX [IX_ReportFile_ItemId] ON [ReportFile] ([ItemId]);
GO


CREATE INDEX [IX_ReportFile_StoredFileId] ON [ReportFile] ([StoredFileId]);
GO


CREATE UNIQUE INDEX [IX_ReportGroup_Name] ON [ReportGroup] ([Name]);
GO


CREATE UNIQUE INDEX [IX_ReportItem_Code] ON [ReportItem] ([Code]);
GO


CREATE INDEX [IX_ReportItem_GroupId] ON [ReportItem] ([GroupId]);
GO


CREATE INDEX [IX_ReportRecentActivity_ClientId_UserId_OccurredOn] ON [ReportRecentActivity] ([ClientId], [UserId], [OccurredOn]);
GO


CREATE INDEX [IX_ReportRunLog_DefinitionId_StartedOn] ON [ReportRunLog] ([DefinitionId], [StartedOn]);
GO


CREATE UNIQUE INDEX [IX_ReportSchedule_DefinitionId] ON [ReportSchedule] ([DefinitionId]);
GO


CREATE INDEX [IX_ReportSchedule_Status_NextRunDate] ON [ReportSchedule] ([Status], [NextRunDate]);
GO


CREATE INDEX [IX_RiskAddress_PolicyId] ON [RiskAddress] ([PolicyId]);
GO


CREATE UNIQUE INDEX [IX_RiskLocation_PolicyId] ON [RiskLocation] ([PolicyId]);
GO


CREATE UNIQUE INDEX [IX_ScreenPermissions_GroupId_ScreenID_ClientID] ON [ScreenPermissions] ([GroupId], [ScreenID], [ClientID]) WHERE [GroupId] IS NOT NULL;
GO


CREATE INDEX [IX_ScreenPermissions_ScreenID] ON [ScreenPermissions] ([ScreenID]);
GO


CREATE UNIQUE INDEX [uix_screen_permissions_client_rights] ON [ScreenPermissions] ([ClientID], [ScreenID]) WHERE group_id IS NULL;
GO


CREATE UNIQUE INDEX [IX_StateCancellationDays_ClientId_StateAbbreviation] ON [StateCancellationDays] ([ClientId], [StateAbbreviation]);
GO


CREATE INDEX [IX_Task_AssignedTo] ON [Task] ([AssignedTo]);
GO


CREATE UNIQUE INDEX [IX_TempAdjuster_ClientId_UserCode] ON [TempAdjuster] ([ClientId], [UserCode]);
GO


CREATE INDEX [IX_TempClaimParty_ClaimId_ClientId] ON [TempClaimParty] ([ClaimId], [ClientId]);
GO


CREATE INDEX [IX_TempClaimReport_ClaimId_ClientId] ON [TempClaimReport] ([ClaimId], [ClientId]);
GO


CREATE INDEX [IX_TempClaimWitness_ClaimId_ClientId] ON [TempClaimWitness] ([ClaimId], [ClientId]);
GO


CREATE INDEX [IX_TemplateDocument_TemplateId] ON [TemplateDocument] ([TemplateId]);
GO


CREATE INDEX [IX_TemplateState_TemplateId] ON [TemplateState] ([TemplateId]);
GO


CREATE UNIQUE INDEX [IX_User_Email_ClientId] ON [User] ([Email], [ClientId]);
GO


CREATE INDEX [IX_User_App_ProducerId] ON [User_App] ([ProducerId]);
GO


CREATE INDEX [IX_UserPasswordReset_UserId] ON [UserPasswordReset] ([UserId]);
GO


CREATE INDEX [IX_Worksheet_ApprovedBy] ON [Worksheet] ([ApprovedBy]);
GO


CREATE INDEX [IX_Worksheet_CreatedBy] ON [Worksheet] ([CreatedBy]);
GO


CREATE INDEX [IX_Worksheet_EscalatedTo] ON [Worksheet] ([EscalatedTo]);
GO


CREATE INDEX [IX_Worksheet_Updatedby] ON [Worksheet] ([Updatedby]);
GO


CREATE INDEX [IX_WorksheetPayment_WorksheetId] ON [WorksheetPayment] ([WorksheetId]);
GO


CREATE INDEX [IX_WorksheetReserve_WorksheetId] ON [WorksheetReserve] ([WorksheetId]);
GO


ALTER TABLE [Account] ADD CONSTRAINT [FK_Account_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]);
GO


ALTER TABLE [AdditionalInsured] ADD CONSTRAINT [FK_AdditionalInsured_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [AdditionalOrganisation] ADD CONSTRAINT [FK_AdditionalOrganisation_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Audits] ADD CONSTRAINT [FK_Audits_PolicyTransactions_App_TransactionId] FOREIGN KEY ([TransactionId]) REFERENCES [PolicyTransactions_App] ([Id]);
GO


ALTER TABLE [BankDetail] ADD CONSTRAINT [FK_BankDetail_Payee_App_PayeeId] FOREIGN KEY ([PayeeId]) REFERENCES [Payee_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [CancellationPaymentTransaction] ADD CONSTRAINT [FK_CancellationPaymentTransaction_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Claim] ADD CONSTRAINT [FK_Claim_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Claim] ADD CONSTRAINT [FK_Claim_User_App_AssignedTo] FOREIGN KEY ([AssignedTo]) REFERENCES [User_App] ([Id]);
GO


ALTER TABLE [ClaimAuthority] ADD CONSTRAINT [FK_ClaimAuthority_User_App_UserId] FOREIGN KEY ([UserId]) REFERENCES [User_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [ClaimLetter] ADD CONSTRAINT [FK_ClaimLetter_User_App_CreatedBy] FOREIGN KEY ([CreatedBy]) REFERENCES [User_App] ([Id]) ON DELETE SET NULL;
GO


ALTER TABLE [ClaimLetter] ADD CONSTRAINT [FK_ClaimLetter_User_App_UpdatedBy] FOREIGN KEY ([UpdatedBy]) REFERENCES [User_App] ([Id]) ON DELETE SET NULL;
GO


ALTER TABLE [ClaimTaskAuditLog] ADD CONSTRAINT [FK_ClaimTaskAuditLog_Task_ClaimTaskId] FOREIGN KEY ([ClaimTaskId]) REFERENCES [Task] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [ClaimTaskAuditLog] ADD CONSTRAINT [FK_ClaimTaskAuditLog_User_App_UserId] FOREIGN KEY ([UserId]) REFERENCES [User_App] ([Id]) ON DELETE SET NULL;
GO


ALTER TABLE [ClaimTaskDocument] ADD CONSTRAINT [FK_ClaimTaskDocument_Task_ClaimTaskId] FOREIGN KEY ([ClaimTaskId]) REFERENCES [Task] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [CommissionPaymentTransaction] ADD CONSTRAINT [FK_CommissionPaymentTransaction_PolicyCommission_App_PolicyCommissionId] FOREIGN KEY ([PolicyCommissionId]) REFERENCES [PolicyCommission_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Configuration] ADD CONSTRAINT [FK_Configuration_User_App_UpdatedBy] FOREIGN KEY ([UpdatedBy]) REFERENCES [User_App] ([Id]);
GO


ALTER TABLE [DashboardPreference] ADD CONSTRAINT [FK_DashboardPreference_User_App_UserId] FOREIGN KEY ([UserId]) REFERENCES [User_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [GroupUser] ADD CONSTRAINT [FK_GroupUser_User_App_UserId] FOREIGN KEY ([UserId]) REFERENCES [User_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Insured] ADD CONSTRAINT [FK_Insured_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]);
GO


ALTER TABLE [IntermediaryProducerAddress] ADD CONSTRAINT [FK_IntermediaryProducerAddress_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]);
GO


ALTER TABLE [Note] ADD CONSTRAINT [FK_Note_Policy_App_PolicyId] FOREIGN KEY ([PolicyId]) REFERENCES [Policy_App] ([Id]) ON DELETE CASCADE;
GO


ALTER TABLE [Policy] ADD CONSTRAINT [FK_Policy_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]);
GO


ALTER TABLE [Policy] ADD CONSTRAINT [FK_Policy_User_App_CreatedBy] FOREIGN KEY ([CreatedBy]) REFERENCES [User_App] ([Id]);
GO


ALTER TABLE [Policy] ADD CONSTRAINT [FK_Policy_User_App_UpdatedBy] FOREIGN KEY ([UpdatedBy]) REFERENCES [User_App] ([Id]);
GO


ALTER TABLE [PolicyCommission] ADD CONSTRAINT [FK_PolicyCommission_Producer_App_ProducerId] FOREIGN KEY ([ProducerId]) REFERENCES [Producer_App] ([Id]);
GO


ALTER TABLE [Producer] ADD CONSTRAINT [FK_Producer_Producer_App_ManagerId] FOREIGN KEY ([ManagerId]) REFERENCES [Producer_App] ([Id]);
GO


