CREATE TYPE "experience_category" AS ENUM (
    'ZERO_TO_THREE',
    'THREE_TO_FIVE',
    'FIVE_TO_TEN',
    'TEN_PLUS'
);

ALTER TABLE "users"
ADD COLUMN "position" VARCHAR(100),
ADD COLUMN "experience_category" "experience_category",
ADD COLUMN "profile_picture_key" VARCHAR;
