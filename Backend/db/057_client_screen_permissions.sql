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

-- Databases where an earlier version of this script created client_screen_permissions:
-- move its rows into screen_permissions, then drop it.
DO $$
BEGIN
    IF to_regclass('public.client_screen_permissions') IS NOT NULL THEN
        INSERT INTO screen_permissions (group_id, screen_id, client_id,
            is_view_permission, is_create_permission, is_edit_permission, is_duplicate_permission,
            is_upload_permission, is_download_permission, is_view_sensitive_info,
            is_access_sensitive_doc, is_approve_reject, updated_by, updated_on)
        SELECT NULL, c.screen_id, c.client_id,
            c.is_view_permission, c.is_create_permission, c.is_edit_permission, c.is_duplicate_permission,
            c.is_upload_permission, c.is_download_permission, c.is_view_sensitive_info,
            c.is_access_sensitive_doc, c.is_approve_reject, c.updated_by, c.updated_on
        FROM client_screen_permissions c
        WHERE NOT EXISTS (
            SELECT 1 FROM screen_permissions sp
            WHERE sp.group_id IS NULL AND sp.client_id = c.client_id AND sp.screen_id = c.screen_id);

        DROP TABLE client_screen_permissions;
    END IF;
END $$;
