CREATE TYPE "user_role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "leave_request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "balance_transaction_type" AS ENUM (
    'REQUEST_SUBMITTED',
    'REQUEST_APPROVED',
    'REQUEST_REJECTED',
    'REQUEST_CANCELLED',
    'QUOTA_ADJUSTED',
    'YEARLY_ROLLOVER'
);

ALTER TABLE "User" RENAME TO "users";
ALTER TABLE "users" ADD COLUMN "full_name" TEXT NOT NULL DEFAULT '';
UPDATE "users"
SET "full_name" = COALESCE(
    NULLIF(BTRIM(CONCAT_WS(' ', NULLIF("firstName", ''), NULLIF("lastName", ''))), ''),
    "email"
);
ALTER TABLE "users" ALTER COLUMN "full_name" DROP DEFAULT;
ALTER TABLE "users" RENAME COLUMN "password" TO "password_hash";
ALTER TABLE "users" RENAME COLUMN "active" TO "is_active";
ALTER TABLE "users" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "users" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "users" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "role" "user_role" NOT NULL DEFAULT 'USER';
UPDATE "users" AS u
SET "role" = CASE WHEN LOWER(r."name") = 'admin' THEN 'ADMIN'::"user_role" ELSE 'USER'::"user_role" END
FROM "Roles" AS r
WHERE u."roleId" = r."id";
ALTER TABLE "users" DROP CONSTRAINT "User_roleId_fkey";
DROP INDEX "User_email_key";
DROP INDEX "User_roleId_idx";
ALTER TABLE "users" DROP COLUMN "firstName";
ALTER TABLE "users" DROP COLUMN "lastName";
ALTER TABLE "users" DROP COLUMN "roleId";
ALTER TABLE "users" RENAME CONSTRAINT "User_pkey" TO "users_pkey";
ALTER TABLE "users" ALTER COLUMN "updated_at" DROP DEFAULT;
DROP TABLE "Roles";
CREATE UNIQUE INDEX "users_active_email_key" ON "users" (LOWER("email")) WHERE "deleted_at" IS NULL;
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

CREATE TABLE "leave_quotas" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "total_days" DECIMAL(7,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "leave_quotas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "leave_quotas_total_days_check" CHECK ("total_days" >= 0)
);

CREATE TABLE "leave_balances" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "quota" DECIMAL(7,2) NOT NULL,
    "opening_balance" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "used" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "pending" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "closing_balance" DECIMAL(7,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "leave_balances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "leave_balances_closing_balance_check"
        CHECK ("closing_balance" = "opening_balance" + "quota" - "used" - "pending")
);

CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "balance_id" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "days" DECIMAL(7,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "leave_request_status" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "leave_requests_dates_check" CHECK ("end_date" >= "start_date"),
    CONSTRAINT "leave_requests_days_check" CHECK ("days" > 0),
    CONSTRAINT "leave_requests_rejection_reason_check"
        CHECK ("status" <> 'REJECTED' OR NULLIF(BTRIM("rejection_reason"), '') IS NOT NULL)
);

CREATE TABLE "leave_balance_transactions" (
    "id" TEXT NOT NULL,
    "balance_id" TEXT NOT NULL,
    "leave_request_id" TEXT,
    "actor_id" TEXT NOT NULL,
    "type" "balance_transaction_type" NOT NULL,
    "quota_change" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "opening_balance_change" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "used_change" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "pending_change" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "closing_balance_change" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "leave_balance_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "holidays" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "leave_balances_user_id_year_active_key"
    ON "leave_balances"("user_id", "year") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "leave_quotas_user_id_year_active_key"
    ON "leave_quotas"("user_id", "year") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");
CREATE UNIQUE INDEX "leave_balances_user_id_id_key" ON "leave_balances"("user_id", "id");
CREATE UNIQUE INDEX "leave_requests_balance_id_id_key" ON "leave_requests"("balance_id", "id");

CREATE INDEX "leave_quotas_user_id_year_idx" ON "leave_quotas"("user_id", "year");
CREATE INDEX "leave_quotas_deleted_at_idx" ON "leave_quotas"("deleted_at");
CREATE INDEX "leave_balances_user_id_year_idx" ON "leave_balances"("user_id", "year");
CREATE INDEX "leave_balances_deleted_at_idx" ON "leave_balances"("deleted_at");
CREATE INDEX "leave_requests_user_id_status_idx" ON "leave_requests"("user_id", "status");
CREATE INDEX "leave_requests_balance_id_status_idx" ON "leave_requests"("balance_id", "status");
CREATE INDEX "leave_requests_start_date_end_date_idx" ON "leave_requests"("start_date", "end_date");
CREATE INDEX "leave_requests_deleted_at_idx" ON "leave_requests"("deleted_at");
CREATE INDEX "leave_balance_transactions_balance_id_created_at_idx"
    ON "leave_balance_transactions"("balance_id", "created_at");
CREATE INDEX "leave_balance_transactions_leave_request_id_idx"
    ON "leave_balance_transactions"("leave_request_id");
CREATE INDEX "leave_balance_transactions_actor_id_idx" ON "leave_balance_transactions"("actor_id");
CREATE INDEX "leave_balance_transactions_deleted_at_idx"
    ON "leave_balance_transactions"("deleted_at");
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx"
    ON "audit_logs"("entity_type", "entity_id", "created_at");
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");
CREATE INDEX "audit_logs_deleted_at_idx" ON "audit_logs"("deleted_at");
CREATE INDEX "refresh_tokens_user_id_expires_at_idx" ON "refresh_tokens"("user_id", "expires_at");
CREATE INDEX "refresh_tokens_deleted_at_idx" ON "refresh_tokens"("deleted_at");
CREATE INDEX "holidays_date_idx" ON "holidays"("date");
CREATE INDEX "holidays_deleted_at_idx" ON "holidays"("deleted_at");

ALTER TABLE "leave_quotas"
    ADD CONSTRAINT "leave_quotas_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_balances"
    ADD CONSTRAINT "leave_balances_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_requests"
    ADD CONSTRAINT "leave_requests_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_requests"
    ADD CONSTRAINT "leave_requests_user_balance_fkey"
    FOREIGN KEY ("user_id", "balance_id") REFERENCES "leave_balances"("user_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_balance_transactions"
    ADD CONSTRAINT "leave_balance_transactions_balance_id_fkey"
    FOREIGN KEY ("balance_id") REFERENCES "leave_balances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_balance_transactions"
    ADD CONSTRAINT "leave_balance_transactions_balance_request_fkey"
    FOREIGN KEY ("balance_id", "leave_request_id") REFERENCES "leave_requests"("balance_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "leave_balance_transactions"
    ADD CONSTRAINT "leave_balance_transactions_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs"
    ADD CONSTRAINT "audit_logs_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
