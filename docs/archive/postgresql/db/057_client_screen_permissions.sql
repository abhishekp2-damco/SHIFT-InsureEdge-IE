-- SOTP-146: Client Management "Assign Client Rights" - Client Rights.
-- The screens (modules / sub-modules) a client is granted on the InsureEdge platform. They are
-- stored in the existing screen_permissions table (same 9 permission flags as group rights):
--   group_id IS NULL     -> a Client Right (one row per client and screen)
--   group_id IS NOT NULL -> a User Group right (unchanged)
-- No row for a screen means the client has no access to it. Client Rights are the limit for the
-- client's User Groups, Users and Intermediaries (see ClientRightsLimit).
-- Queries on group rights must filter on group_id, so that Client Rights rows are never read as
-- group rights.

ALTER TABLE screen_permissions ALTER COLUMN group_id DROP NOT NULL;

ALTER TABLE screen_permissions ADD COLUMN IF NOT EXISTS updated_by bigint REFERENCES "user"(id);
ALTER TABLE screen_permissions ADD COLUMN IF NOT EXISTS updated_on timestamptz;

-- UNIQUE (group_id, screen_id, client_id) does not block duplicates when group_id is NULL,
-- so Client Rights rows get their own unique index.
CREATE UNIQUE INDEX IF NOT EXISTS uix_screen_permissions_client_rights
    ON screen_permissions (client_id, screen_id)
    WHERE group_id IS NULL;
