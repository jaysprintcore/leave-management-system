CREATE TYPE "leave_day_type" AS ENUM ('FULL', 'HALF_FIRST', 'HALF_SECOND');

ALTER TABLE "leave_requests"
ADD COLUMN "day_type" "leave_day_type" NOT NULL DEFAULT 'FULL';

ALTER TABLE "leave_requests"
ADD CONSTRAINT "leave_requests_day_type_days_check"
CHECK (
    "days" > 0
    AND (
        "day_type" = 'FULL'
        OR ("start_date" = "end_date" AND "days" = 0.5)
    )
);

CREATE INDEX "users_created_at_idx" ON "users" ("created_at");
CREATE INDEX "leave_requests_user_id_created_at_idx"
ON "leave_requests" ("user_id", "created_at");
CREATE INDEX "leave_requests_status_created_at_idx"
ON "leave_requests" ("status", "created_at");
