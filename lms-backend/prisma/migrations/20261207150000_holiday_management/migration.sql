DO $$
DECLARE
    duplicate_dates TEXT;
BEGIN
    SELECT string_agg(to_char(duplicate_date, 'YYYY-MM-DD'), ', ')
    INTO duplicate_dates
    FROM (
        SELECT "date" AS duplicate_date
        FROM "holidays"
        WHERE "deleted_at" IS NULL
        GROUP BY "date"
        HAVING COUNT(*) > 1
    ) AS duplicates;

    IF duplicate_dates IS NOT NULL THEN
        RAISE EXCEPTION
            'Cannot add active holiday date uniqueness. Resolve duplicate non-deleted dates first: %',
            duplicate_dates;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM "holidays"
        WHERE length("name") > 100
    ) THEN
        RAISE EXCEPTION
            'Cannot limit holiday names to 100 characters. Shorten existing names first.';
    END IF;
END $$;

ALTER TABLE "holidays"
    ALTER COLUMN "name" TYPE VARCHAR(100),
    ADD COLUMN "description" VARCHAR(255),
    ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN "created_by_id" TEXT;

CREATE UNIQUE INDEX "holidays_date_non_deleted_key"
    ON "holidays"("date")
    WHERE "deleted_at" IS NULL;

CREATE INDEX "holidays_created_by_id_idx"
    ON "holidays"("created_by_id");

ALTER TABLE "holidays"
    ADD CONSTRAINT "holidays_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
