-- SOTP-146: Client Management "Assign Client Rights" - Client Rights.
-- The screens (modules / sub-modules) a client is granted on the InsureEdge platform, with the
-- same 9 permission flags as screen_permissions (groups) and intermediary_screen_permissions.
-- One row per (client, screen); a screen with no row means the client has no access to it.
-- Not enforced by PermissionResolver yet (client rights as a ceiling on group grants is a
-- separate story).

CREATE TABLE IF NOT EXISTS client_screen_permissions (
    id                        bigserial   PRIMARY KEY,
    client_id                 bigint      NOT NULL REFERENCES client(id) ON DELETE CASCADE,
    screen_id                 bigint      NOT NULL REFERENCES app_screen(id),
    is_view_permission        boolean     NOT NULL DEFAULT false,
    is_create_permission      boolean     NOT NULL DEFAULT false,
    is_edit_permission        boolean     NOT NULL DEFAULT false,
    is_duplicate_permission   boolean     NOT NULL DEFAULT false,
    is_upload_permission      boolean     NOT NULL DEFAULT false,
    is_download_permission    boolean     NOT NULL DEFAULT false,
    is_view_sensitive_info    boolean     NOT NULL DEFAULT false,
    is_access_sensitive_doc   boolean     NOT NULL DEFAULT false,
    is_approve_reject         boolean     NOT NULL DEFAULT false,
    updated_by                bigint      REFERENCES "user"(id),
    updated_on                timestamptz NOT NULL DEFAULT now(),
    UNIQUE (client_id, screen_id)
);
