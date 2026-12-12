-- Local/dev seed: Assigned Products needs at least one client company, otherwise "List of Client Companies" is
-- empty and a product cannot be added. Adds "Sierra Specialty Insurance Company" to every client that has none.
-- Idempotent - safe to re-run.

BEGIN;

INSERT INTO client_company (client_id, company_code, company_name, status)
SELECT c.id, '10001', 'Sierra Specialty Insurance Company', 'Active'
FROM client c
WHERE NOT EXISTS (SELECT 1 FROM client_company cc WHERE cc.client_id = c.id);

COMMIT;
