-- SOTP-177: Client Company Products - LOB & Products Access.
-- Aligns the Line of Business / Sub-Product master with the story's mapping table (the 009 seed
-- had placeholder sub-products) and adds display_order so sub-products list in the story's order.
-- LOBs that "don't have any sub-products" (Personal/Commercial Inland Marine and Umbrella,
-- Commercial Business Owners) end up with none; such a LOB is selected for a company when it has
-- a company_product_access row.
-- Safe to re-run. Renames keep existing selections; sub-products removed from the master also
-- lose their company selections (company_product_sub_product has no ON DELETE CASCADE).
-- Run AFTER 057_client_screen_permissions.sql.

BEGIN;

ALTER TABLE insurance_sub_product ADD COLUMN IF NOT EXISTS display_order int NOT NULL DEFAULT 0;

-- Make sure every LOB in the story exists (009 already seeds them; this is for safety).
INSERT INTO insurance_product (product_name, category) VALUES
    ('Auto', 'Personal'), ('Dwelling Fire', 'Personal'), ('Homeowners', 'Personal'),
    ('Inland Marine', 'Personal'), ('Umbrella', 'Personal'),
    ('Auto', 'Commercial'), ('Business Owners', 'Commercial'), ('General Liability', 'Commercial'),
    ('Inland Marine', 'Commercial'), ('Property', 'Commercial'), ('Umbrella', 'Commercial'),
    ('Workmen Compensation', 'Commercial'),
    ('E&S Homeowners', 'Specialty')
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE lob_sub_product_master (category text, product_name text, sub_product_name text, display_order int) ON COMMIT DROP;
INSERT INTO lob_sub_product_master VALUES
    ('Personal', 'Auto', 'Assigned Risk', 1),
    ('Personal', 'Auto', 'Standard Auto', 2),
    ('Personal', 'Dwelling Fire', 'DF-1', 1),
    ('Personal', 'Dwelling Fire', 'DF-2', 2),
    ('Personal', 'Dwelling Fire', 'DF-3', 3),
    ('Personal', 'Homeowners', 'HO 1', 1),
    ('Personal', 'Homeowners', 'HO 2', 2),
    ('Personal', 'Homeowners', 'HO 3', 3),
    ('Personal', 'Homeowners', 'HO 4', 4),
    ('Personal', 'Homeowners', 'HO 5', 5),
    ('Personal', 'Homeowners', 'HO 6', 6),
    ('Personal', 'Homeowners', 'HO 8', 7),
    ('Commercial', 'Auto', 'Auto Dealers', 1),
    ('Commercial', 'Auto', 'Business Auto', 2),
    ('Commercial', 'Auto', 'Garage Keepers', 3),
    ('Commercial', 'General Liability', 'CGL', 1),
    ('Commercial', 'General Liability', 'Electronic Data Liability', 2),
    ('Commercial', 'General Liability', 'Liquor Liability', 3),
    ('Commercial', 'General Liability', 'Owners and Contractors Protective Liability', 4),
    ('Commercial', 'General Liability', 'Pollution Liability', 5),
    ('Commercial', 'General Liability', 'Product Withdrawal Liability', 6),
    ('Commercial', 'General Liability', 'Railroad Protective Liability', 7),
    ('Commercial', 'General Liability', 'Underground Storage Tank Liability', 8),
    ('Commercial', 'Inland Marine', 'Accounts Receivable Coverage', 1),
    ('Commercial', 'Inland Marine', 'Camera and Musical Instrument Dealers Coverage', 2),
    ('Commercial', 'Inland Marine', 'Commercial Articles Coverage', 3),
    ('Commercial', 'Inland Marine', 'Equipment Dealers Coverage', 4),
    ('Commercial', 'Inland Marine', 'ETC', 5),
    ('Commercial', 'Inland Marine', 'Film Coverage', 6),
    ('Commercial', 'Inland Marine', 'Floor Plan Coverage', 7),
    ('Commercial', 'Inland Marine', 'Jewelers Block Coverage', 8),
    ('Commercial', 'Inland Marine', 'Mail Coverage', 9),
    ('Commercial', 'Inland Marine', 'Physicians and Surgeons Equipment Coverage', 10),
    ('Commercial', 'Inland Marine', 'Signs Coverage', 11),
    ('Commercial', 'Inland Marine', 'Theatrical Property Coverage', 12),
    ('Commercial', 'Inland Marine', 'Valuable Papers and Records Coverage', 13),
    ('Commercial', 'Property', 'Builders Risk Coverage', 1),
    ('Commercial', 'Property', 'Building and Personal Property Coverage', 2),
    ('Commercial', 'Property', 'Business Income Coverage', 3),
    ('Commercial', 'Property', 'Condominium Association Coverage', 4),
    ('Commercial', 'Property', 'Condominium Commercial Unit-Owners Coverage', 5),
    ('Commercial', 'Property', 'Extra Expense Coverage', 6),
    ('Commercial', 'Property', 'Leasehold Interest Coverage', 7),
    ('Commercial', 'Property', 'Legal Liability Coverage', 8),
    ('Commercial', 'Property', 'Mortgageholders Errors and Omissions Coverage', 9),
    ('Commercial', 'Workmen Compensation', 'Assigned Risk', 1),
    ('Commercial', 'Workmen Compensation', 'Standard', 2),
    ('Specialty', 'E&S Homeowners', 'SuperPerils', 1);

-- 1. Renames of placeholder names that mean the same sub-product (keeps company selections).
UPDATE insurance_sub_product s SET sub_product_name = r.new_name
FROM insurance_product p,
     (VALUES ('Personal', 'Homeowners', 'HO-3', 'HO 3'),
             ('Personal', 'Homeowners', 'HO-5', 'HO 5'),
             ('Commercial', 'Auto', 'Garagekeepers', 'Garage Keepers'),
             ('Commercial', 'Workmen Compensation', 'WC Standard', 'Standard')) AS r(category, product_name, old_name, new_name)
WHERE s.product_id = p.id AND p.category = r.category AND p.product_name = r.product_name
  AND s.sub_product_name = r.old_name
  AND NOT EXISTS (SELECT 1 FROM insurance_sub_product x WHERE x.product_id = p.id AND x.sub_product_name = r.new_name);

-- 2. Remove sub-products that are not in the master (their selections first: FK has no cascade).
DELETE FROM company_product_sub_product cps
USING insurance_sub_product s, insurance_product p
WHERE cps.sub_product_id = s.id AND s.product_id = p.id
  AND NOT EXISTS (SELECT 1 FROM lob_sub_product_master m
                  WHERE m.category = p.category AND m.product_name = p.product_name AND m.sub_product_name = s.sub_product_name);

DELETE FROM insurance_sub_product s
USING insurance_product p
WHERE s.product_id = p.id
  AND NOT EXISTS (SELECT 1 FROM lob_sub_product_master m
                  WHERE m.category = p.category AND m.product_name = p.product_name AND m.sub_product_name = s.sub_product_name);

-- 3. Add missing sub-products and set the display order.
INSERT INTO insurance_sub_product (product_id, sub_product_name, display_order)
SELECT p.id, m.sub_product_name, m.display_order
FROM lob_sub_product_master m
JOIN insurance_product p ON p.category = m.category AND p.product_name = m.product_name
WHERE NOT EXISTS (SELECT 1 FROM insurance_sub_product s WHERE s.product_id = p.id AND s.sub_product_name = m.sub_product_name);

UPDATE insurance_sub_product s SET display_order = m.display_order
FROM insurance_product p, lob_sub_product_master m
WHERE s.product_id = p.id AND m.category = p.category AND m.product_name = p.product_name
  AND m.sub_product_name = s.sub_product_name AND s.display_order <> m.display_order;

CREATE UNIQUE INDEX IF NOT EXISTS uix_sub_product_name ON insurance_sub_product(product_id, sub_product_name);

COMMIT;
