-- InsureEdge_App_DEV: the app's line-of-business catalogue, seeded from the legacy SYS.Product table.
-- SYS.Product holds lines of business (IsSubProduct = 0) and their sub-products (IsSubProduct = 1,
-- ParentProductId = line). Ids are preserved, so legacy references (CompanyProduct.ProductId,
-- PolicyProduct.ProductId, IntermediaryCommission.ProductId, ...) stay valid.
-- ProductType -> Category: 1 = Personal, 2 = Specialty, 3 = Commercial.
-- Run after 002_app_schema.sql and the reference-data seed (which copies SYS.Product). Safe to re-run.
SET NOCOUNT ON;
GO

-- Upgrade from the first local build, where InsuranceProduct was (wrongly) mapped onto SYS.InsuranceProduct
-- with an InsuranceProduct_App companion table.
IF OBJECT_ID(N'dbo.[FK_InsuranceSubProduct_InsuranceProduct_App_ProductId]', N'F') IS NOT NULL
    ALTER TABLE [dbo].[InsuranceSubProduct] DROP CONSTRAINT [FK_InsuranceSubProduct_InsuranceProduct_App_ProductId];
IF OBJECT_ID(N'dbo.[InsuranceProduct_App]', N'U') IS NOT NULL
    DROP TABLE [dbo].[InsuranceProduct_App];
GO

SET IDENTITY_INSERT [dbo].[InsuranceProductCatalog] ON;
MERGE [dbo].[InsuranceProductCatalog] AS t
USING (
    SELECT p.Id, p.ProductName,
           CASE p.ProductType WHEN N'1' THEN N'Personal' WHEN N'2' THEN N'Specialty' WHEN N'3' THEN N'Commercial' ELSE N'Personal' END AS Category,
           CAST(ISNULL(p.IsActive, 1) AS bit) AS IsActive
    FROM [dbo].[Product] p
    WHERE ISNULL(p.IsSubProduct, 0) = 0
) AS s ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET ProductName = s.ProductName, Category = s.Category, IsActive = s.IsActive
WHEN NOT MATCHED THEN INSERT (Id, ProductName, Category, IsActive) VALUES (s.Id, s.ProductName, s.Category, s.IsActive);
SET IDENTITY_INSERT [dbo].[InsuranceProductCatalog] OFF;
GO

SET IDENTITY_INSERT [dbo].[InsuranceSubProduct] ON;
MERGE [dbo].[InsuranceSubProduct] AS t
USING (
    SELECT p.Id, p.ParentProductId AS ProductId, p.ProductName AS SubProductName
    FROM [dbo].[Product] p
    WHERE p.IsSubProduct = 1 AND p.ParentProductId IN (SELECT Id FROM [dbo].[InsuranceProductCatalog])
) AS s ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET ProductId = s.ProductId, SubProductName = s.SubProductName
WHEN NOT MATCHED THEN INSERT (Id, ProductId, SubProductName) VALUES (s.Id, s.ProductId, s.SubProductName);
SET IDENTITY_INSERT [dbo].[InsuranceSubProduct] OFF;
GO

-- Upgrade path: link sub-products to the catalogue (a fresh 002_app_schema.sql already creates this).
IF OBJECT_ID(N'dbo.[FK_InsuranceSubProduct_InsuranceProductCatalog_ProductId]', N'F') IS NULL
    ALTER TABLE [dbo].[InsuranceSubProduct] ADD CONSTRAINT [FK_InsuranceSubProduct_InsuranceProductCatalog_ProductId]
        FOREIGN KEY ([ProductId]) REFERENCES [dbo].[InsuranceProductCatalog] ([Id]) ON DELETE CASCADE;
GO
