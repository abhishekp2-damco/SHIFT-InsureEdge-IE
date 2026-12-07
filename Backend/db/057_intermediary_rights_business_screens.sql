-- Distribution Management > Assigned Rights (legacy parity): the legacy rights list has a Business group under
-- Quotes & Policies with "New Application - Full" and a Business "Policy Summary". Add those two screens.
-- They are hidden (is_visible = false) so User Group / User rights lists are unchanged; the intermediary rights tab
-- asks for hidden screens explicitly. Idempotent - safe to re-run.

BEGIN;

INSERT INTO app_screen (screen_code, screen_name, module_id, is_visible)
SELECT 'NEWAPPLICATIONFULLBUSINESS', 'New Application - Full', 4, false
WHERE NOT EXISTS (SELECT 1 FROM app_screen WHERE screen_code = 'NEWAPPLICATIONFULLBUSINESS');

INSERT INTO app_screen (screen_code, screen_name, module_id, is_visible)
SELECT 'POLICYSUMMARYBUSINESS', 'Policy Summary (Business)', 4, false
WHERE NOT EXISTS (SELECT 1 FROM app_screen WHERE screen_code = 'POLICYSUMMARYBUSINESS');

COMMIT;
