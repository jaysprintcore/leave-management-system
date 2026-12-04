BEGIN;

DROP TABLE "password_reset_tokens";

ALTER TABLE "users"
DROP COLUMN "password_changed_at";

COMMIT;
