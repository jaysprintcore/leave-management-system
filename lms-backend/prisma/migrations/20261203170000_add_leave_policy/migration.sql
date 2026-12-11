CREATE TABLE "leave_policies" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "default_annual_quota" DECIMAL(7,2) NOT NULL DEFAULT 12,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "leave_policies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "leave_policies_singleton_id_check" CHECK ("id" = 1),
    CONSTRAINT "leave_policies_default_annual_quota_check"
        CHECK ("default_annual_quota" >= 0 AND "default_annual_quota" <= 366)
);

CREATE INDEX "leave_policies_deleted_at_idx" ON "leave_policies"("deleted_at");

INSERT INTO "leave_policies" ("id", "default_annual_quota", "updated_at")
VALUES (1, 12, CURRENT_TIMESTAMP);
