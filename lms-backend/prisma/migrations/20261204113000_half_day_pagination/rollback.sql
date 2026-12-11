BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "leave_requests" WHERE "day_type" <> 'FULL'
    ) THEN
        RAISE EXCEPTION 'Cannot roll back: half-day leave requests exist.';
    END IF;
END $$;

DROP INDEX "users_created_at_idx";
DROP INDEX "leave_requests_user_id_created_at_idx";
DROP INDEX "leave_requests_status_created_at_idx";

ALTER TABLE "leave_requests"
DROP CONSTRAINT "leave_requests_day_type_days_check";

ALTER TABLE "leave_requests"
DROP COLUMN "day_type";

DROP TYPE "leave_day_type";

COMMIT;
