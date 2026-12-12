-- InsureEdge_App_DEV: SOTP-177 Client Company Products - LOB & Products Access, on SQL Server
-- (PostgreSQL version: docs/archive/postgresql/db/059_lob_sub_products_master.sql).
-- Aligns the Line of Business / Sub-Product master with the story's mapping table and adds DisplayOrder so
-- sub-products list in the story's order. LOBs with no sub-products (Personal/Commercial Inland Marine and
-- Umbrella, Commercial Business Owners) end up with none.
-- Differences from 059, because 007 seeds this catalogue from the legacy SYS.Product table with the legacy Ids:
--   * the legacy names HO-1 ... HO-8 are renamed to HO 1 ... HO 8 in place (059 only had HO-3 / HO-5), so the
--     legacy Ids are kept;
--   * run it after 007 (007 resets the names to the legacy ones on every run). Safe to re-run.
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO
IF COL_LENGTH(N'dbo.InsuranceSubProduct', N'DisplayOrder') IS NULL
    ALTER TABLE [dbo].[InsuranceSubProduct] ADD [DisplayOrder] int NOT NULL
        CONSTRAINT [DF_InsuranceSubProduct_DisplayOrder] DEFAULT 0;
GO
BEGIN TRANSACTION;

-- Make sure every LOB in the story exists (007 already seeds them from SYS.Product; this is for safety).
INSERT INTO [dbo].[InsuranceProductCatalog] (ProductName, Category, IsActive)
SELECT v.ProductName, v.Category, 1
FROM (VALUES (N'Auto', N'Personal'), (N'Dwelling Fire', N'Personal'), (N'Homeowners', N'Personal'),
             (N'Inland Marine', N'Personal'), (N'Umbrella', N'Personal'),
             (N'Auto', N'Commercial'), (N'Business Owners', N'Commercial'), (N'General Liability', N'Commercial'),
             (N'Inland Marine', N'Commercial'), (N'Property', N'Commercial'), (N'Umbrella', N'Commercial'),
             (N'Workmen Compensation', N'Commercial'),
             (N'E&S Homeowners', N'Specialty')) AS v(ProductName, Category)
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[InsuranceProductCatalog] p WHERE p.Category = v.Category AND p.ProductName = v.ProductName);

CREATE TABLE #master (Category nvarchar(30), ProductName nvarchar(75), SubProductName nvarchar(75), DisplayOrder int);
INSERT INTO #master VALUES
    (N'Personal', N'Auto', N'Assigned Risk', 1),
    (N'Personal', N'Auto', N'Standard Auto', 2),
    (N'Personal', N'Dwelling Fire', N'DF-1', 1),
    (N'Personal', N'Dwelling Fire', N'DF-2', 2),
    (N'Personal', N'Dwelling Fire', N'DF-3', 3),
    (N'Personal', N'Homeowners', N'HO 1', 1),
    (N'Personal', N'Homeowners', N'HO 2', 2),
    (N'Personal', N'Homeowners', N'HO 3', 3),
    (N'Personal', N'Homeowners', N'HO 4', 4),
    (N'Personal', N'Homeowners', N'HO 5', 5),
    (N'Personal', N'Homeowners', N'HO 6', 6),
    (N'Personal', N'Homeowners', N'HO 8', 7),
    (N'Commercial', N'Auto', N'Auto Dealers', 1),
    (N'Commercial', N'Auto', N'Business Auto', 2),
    (N'Commercial', N'Auto', N'Garage Keepers', 3),
    (N'Commercial', N'General Liability', N'CGL', 1),
    (N'Commercial', N'General Liability', N'Electronic Data Liability', 2),
    (N'Commercial', N'General Liability', N'Liquor Liability', 3),
    (N'Commercial', N'General Liability', N'Owners and Contractors Protective Liability', 4),
    (N'Commercial', N'General Liability', N'Pollution Liability', 5),
    (N'Commercial', N'General Liability', N'Product Withdrawal Liability', 6),
    (N'Commercial', N'General Liability', N'Railroad Protective Liability', 7),
    (N'Commercial', N'General Liability', N'Underground Storage Tank Liability', 8),
    (N'Commercial', N'Inland Marine', N'Accounts Receivable Coverage', 1),
    (N'Commercial', N'Inland Marine', N'Camera and Musical Instrument Dealers Coverage', 2),
    (N'Commercial', N'Inland Marine', N'Commercial Articles Coverage', 3),
    (N'Commercial', N'Inland Marine', N'Equipment Dealers Coverage', 4),
    (N'Commercial', N'Inland Marine', N'ETC', 5),
    (N'Commercial', N'Inland Marine', N'Film Coverage', 6),
    (N'Commercial', N'Inland Marine', N'Floor Plan Coverage', 7),
    (N'Commercial', N'Inland Marine', N'Jewelers Block Coverage', 8),
    (N'Commercial', N'Inland Marine', N'Mail Coverage', 9),
    (N'Commercial', N'Inland Marine', N'Physicians and Surgeons Equipment Coverage', 10),
    (N'Commercial', N'Inland Marine', N'Signs Coverage', 11),
    (N'Commercial', N'Inland Marine', N'Theatrical Property Coverage', 12),
    (N'Commercial', N'Inland Marine', N'Valuable Papers and Records Coverage', 13),
    (N'Commercial', N'Property', N'Builders Risk Coverage', 1),
    (N'Commercial', N'Property', N'Building and Personal Property Coverage', 2),
    (N'Commercial', N'Property', N'Business Income Coverage', 3),
    (N'Commercial', N'Property', N'Condominium Association Coverage', 4),
    (N'Commercial', N'Property', N'Condominium Commercial Unit-Owners Coverage', 5),
    (N'Commercial', N'Property', N'Extra Expense Coverage', 6),
    (N'Commercial', N'Property', N'Leasehold Interest Coverage', 7),
    (N'Commercial', N'Property', N'Legal Liability Coverage', 8),
    (N'Commercial', N'Property', N'Mortgageholders Errors and Omissions Coverage', 9),
    (N'Commercial', N'Workmen Compensation', N'Assigned Risk', 1),
    (N'Commercial', N'Workmen Compensation', N'Standard', 2),
    (N'Specialty', N'E&S Homeowners', N'SuperPerils', 1);

-- 1. Renames of placeholder / legacy names that mean the same sub-product (keeps Ids and company selections).
UPDATE s SET SubProductName = r.NewName
FROM [dbo].[InsuranceSubProduct] s
JOIN [dbo].[InsuranceProductCatalog] p ON p.Id = s.ProductId
JOIN (VALUES (N'Personal', N'Homeowners', N'HO-1', N'HO 1'),
             (N'Personal', N'Homeowners', N'HO-2', N'HO 2'),
             (N'Personal', N'Homeowners', N'HO-3', N'HO 3'),
             (N'Personal', N'Homeowners', N'HO-4', N'HO 4'),
             (N'Personal', N'Homeowners', N'HO-5', N'HO 5'),
             (N'Personal', N'Homeowners', N'HO-6', N'HO 6'),
             (N'Personal', N'Homeowners', N'HO-8', N'HO 8'),
             (N'Commercial', N'Auto', N'Garagekeepers', N'Garage Keepers'),
             (N'Commercial', N'Workmen Compensation', N'WC Standard', N'Standard')) AS r(Category, ProductName, OldName, NewName)
  ON p.Category = r.Category AND p.ProductName = r.ProductName AND s.SubProductName = r.OldName
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[InsuranceSubProduct] x WHERE x.ProductId = p.Id AND x.SubProductName = r.NewName);

-- 2. Remove sub-products that are not in the master (their company selections first).
DELETE cps FROM [dbo].[CompanyProductSubProduct] cps
JOIN [dbo].[InsuranceSubProduct] s ON s.Id = cps.SubProductId
JOIN [dbo].[InsuranceProductCatalog] p ON p.Id = s.ProductId
WHERE NOT EXISTS (SELECT 1 FROM #master m
                  WHERE m.Category = p.Category AND m.ProductName = p.ProductName AND m.SubProductName = s.SubProductName);

DELETE s FROM [dbo].[InsuranceSubProduct] s
JOIN [dbo].[InsuranceProductCatalog] p ON p.Id = s.ProductId
WHERE NOT EXISTS (SELECT 1 FROM #master m
                  WHERE m.Category = p.Category AND m.ProductName = p.ProductName AND m.SubProductName = s.SubProductName);

-- 3. Add missing sub-products and set the display order.
INSERT INTO [dbo].[InsuranceSubProduct] (ProductId, SubProductName, DisplayOrder)
SELECT p.Id, m.SubProductName, m.DisplayOrder
FROM #master m
JOIN [dbo].[InsuranceProductCatalog] p ON p.Category = m.Category AND p.ProductName = m.ProductName
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[InsuranceSubProduct] s WHERE s.ProductId = p.Id AND s.SubProductName = m.SubProductName);

UPDATE s SET DisplayOrder = m.DisplayOrder
FROM [dbo].[InsuranceSubProduct] s
JOIN [dbo].[InsuranceProductCatalog] p ON p.Id = s.ProductId
JOIN #master m ON m.Category = p.Category AND m.ProductName = p.ProductName AND m.SubProductName = s.SubProductName
WHERE s.DisplayOrder <> m.DisplayOrder;

DROP TABLE #master;
COMMIT;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'uix_sub_product_name' AND object_id = OBJECT_ID(N'dbo.InsuranceSubProduct'))
    CREATE UNIQUE INDEX [uix_sub_product_name] ON [dbo].[InsuranceSubProduct] ([ProductId], [SubProductName]);
GO
