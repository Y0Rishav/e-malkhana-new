-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('ADMIN', 'SHO', 'OFFICER');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "station_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "crime_type" AS ENUM ('THEFT', 'ROBBERY', 'BURGLARY', 'MURDER', 'ASSAULT', 'FRAUD', 'KIDNAPPING', 'DACOITY', 'CYBER_CRIME', 'DRUG_OFFENCE', 'ARMS_ACT', 'DOMESTIC_VIOLENCE', 'SEXUAL_OFFENCE', 'CHEATING', 'OTHER');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "case_status" AS ENUM ('PENDING', 'UNDER_INVESTIGATION', 'IN_COURT', 'DISPOSED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "property_type" AS ENUM ('CASE_RELATED', 'KURKI', 'UNCLAIMED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "belonging_to" AS ENUM ('ACCUSED', 'COMPLAINANT', 'UNKNOWN');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "property_status" AS ENUM ('SEIZED', 'IN_TRANSIT', 'IN_LAB', 'IN_COURT', 'DISPOSED', 'RELEASED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "custody_purpose" AS ENUM ('COURT', 'FSL', 'ANALYSIS', 'STORAGE', 'DISPOSAL', 'RELEASE', 'TRANSFER');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "custody_action" AS ENUM ('MOVED', 'RECEIVED', 'DISPOSED', 'RELEASED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "disposal_type" AS ENUM ('RETURNED', 'DESTROYED', 'AUCTIONED', 'COURT_CUSTODY');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "transfer_item_type" AS ENUM ('CASE', 'PROPERTY');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "transfer_item_status" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- Extensions required for UUID generation and fast trigram search at 300k+ scale
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "transfer_status" AS ENUM ('PENDING', 'COMPLETED');

-- CreateTable
CREATE TABLE "police_stations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(150) NOT NULL,
    "sarkari_id" VARCHAR(64) NOT NULL,
    "district" VARCHAR(100) NOT NULL,
    "address" TEXT NOT NULL,
    "phone" VARCHAR(20),
    "status" "station_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "police_stations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "username" VARCHAR(64) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'OFFICER',
    "officer_id" VARCHAR(64) NOT NULL,
    "police_station_id" UUID NOT NULL,
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(6),
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_number" VARCHAR(80) NOT NULL,
    "crime_number" VARCHAR(64) NOT NULL,
    "crime_year" SMALLINT NOT NULL,
    "police_station_id" UUID NOT NULL,
    "crime_type" "crime_type" NOT NULL,
    "investigating_officer_name" VARCHAR(150) NOT NULL,
    "investigating_officer_id" VARCHAR(64) NOT NULL,
    "fir_date" DATE NOT NULL,
    "act_and_law" TEXT[],
    "section" TEXT[],
    "status" "case_status" NOT NULL DEFAULT 'PENDING',
    "status_updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "disposal_narrative" TEXT,
    "reporting_officer_id" UUID NOT NULL,
    "reported_officer_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "properties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID,
    "police_station_id" UUID NOT NULL,
    "property_tag" VARCHAR(32) NOT NULL,
    "property_type" "property_type" NOT NULL,
    "gd_number" VARCHAR(64),
    "gd_date" DATE,
    "seizure_date" DATE NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "belonging_to" "belonging_to" NOT NULL DEFAULT 'UNKNOWN',
    "nature_of_property" VARCHAR(150) NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "units" VARCHAR(50) NOT NULL,
    "description" TEXT NOT NULL,
    "storage_location" VARCHAR(200) NOT NULL,
    "serial_number" VARCHAR(120),
    "qr_token" VARCHAR(128) NOT NULL,
    "status" "property_status" NOT NULL DEFAULT 'SEIZED',
    "seizing_officer_id" UUID NOT NULL,
    "current_officer_id" UUID NOT NULL,
    "last_movement_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "properties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID NOT NULL,
    "storage_path" TEXT NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "byte_size" BIGINT NOT NULL,
    "sha256_checksum" CHAR(64) NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_images" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "property_id" UUID NOT NULL,
    "media_file_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custody_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "property_id" UUID NOT NULL,
    "from_officer_name" VARCHAR(150) NOT NULL,
    "from_officer_id" VARCHAR(64) NOT NULL,
    "to_officer_name" VARCHAR(150),
    "to_officer_id" VARCHAR(64),
    "from_location" VARCHAR(200) NOT NULL,
    "to_location" VARCHAR(200) NOT NULL,
    "purpose" "custody_purpose" NOT NULL,
    "action" "custody_action" NOT NULL,
    "remarks" TEXT,
    "handler_user_id" UUID NOT NULL,
    "movement_timestamp" TIMESTAMPTZ(6) NOT NULL,
    "prev_hash" CHAR(64) NOT NULL,
    "record_hash" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custody_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disposals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "property_id" UUID NOT NULL,
    "disposal_type" "disposal_type" NOT NULL,
    "court_order_reference" VARCHAR(150) NOT NULL,
    "disposal_date" DATE NOT NULL,
    "disposal_authority" VARCHAR(150) NOT NULL,
    "remarks" TEXT,
    "disposal_photo_file_id" UUID,
    "court_order_pdf_file_id" UUID,
    "handled_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "from_officer_id" UUID NOT NULL,
    "to_officer_id" UUID NOT NULL,
    "transfer_date" DATE NOT NULL,
    "status" "transfer_status" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_request_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "transfer_request_id" UUID NOT NULL,
    "item_type" "transfer_item_type" NOT NULL,
    "case_id" UUID,
    "property_id" UUID,
    "status" "transfer_item_status" NOT NULL DEFAULT 'PENDING',
    "acted_at" TIMESTAMPTZ(6),

    CONSTRAINT "transfer_request_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable (Partitioned monthly by created_at for CERT-In retention & scale)
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_user_id" UUID,
    "actor_role" "user_role",
    "action" VARCHAR(100) NOT NULL,
    "resource_type" VARCHAR(50) NOT NULL,
    "resource_id" VARCHAR(100),
    "ip_address" INET NOT NULL,
    "user_agent" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- Monthly partitions for audit_logs + default fallback partition
CREATE TABLE "audit_logs_2026_11" PARTITION OF "audit_logs" FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00');
CREATE TABLE "audit_logs_2026_12" PARTITION OF "audit_logs" FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_01" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2027-02-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_02" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-02-01 00:00:00+00') TO ('2027-03-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_03" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-03-01 00:00:00+00') TO ('2027-04-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_04" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-04-01 00:00:00+00') TO ('2027-05-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_05" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-05-01 00:00:00+00') TO ('2027-06-01 00:00:00+00');
CREATE TABLE "audit_logs_2027_06" PARTITION OF "audit_logs" FOR VALUES FROM ('2027-06-01 00:00:00+00') TO ('2027-07-01 00:00:00+00');
CREATE TABLE "audit_logs_default" PARTITION OF "audit_logs" DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "police_stations_sarkari_id_key" ON "police_stations"("sarkari_id");

-- CreateIndex
CREATE INDEX "police_stations_district_status_idx" ON "police_stations"("district", "status");

-- CreateIndex
CREATE INDEX "police_stations_status_idx" ON "police_stations"("status");

-- CreateIndex
CREATE UNIQUE INDEX "police_stations_name_district_key" ON "police_stations"("name", "district");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_officer_id_key" ON "users"("officer_id");

-- CreateIndex
CREATE INDEX "users_police_station_id_status_idx" ON "users"("police_station_id", "status");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "cases_reporting_officer_id_status_created_at_idx" ON "cases"("reporting_officer_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "cases_police_station_id_status_created_at_idx" ON "cases"("police_station_id", "status", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "cases_police_station_id_crime_number_crime_year_key" ON "cases"("police_station_id", "crime_number", "crime_year");

-- CreateIndex
CREATE UNIQUE INDEX "cases_police_station_id_case_number_key" ON "cases"("police_station_id", "case_number");

-- CreateIndex
CREATE UNIQUE INDEX "properties_property_tag_key" ON "properties"("property_tag");

-- CreateIndex
CREATE UNIQUE INDEX "properties_qr_token_key" ON "properties"("qr_token");

-- CreateIndex
CREATE INDEX "properties_case_id_status_idx" ON "properties"("case_id", "status");

-- CreateIndex
CREATE INDEX "properties_current_officer_id_created_at_idx" ON "properties"("current_officer_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "properties_police_station_id_status_idx" ON "properties"("police_station_id", "status");

-- CreateIndex
CREATE INDEX "properties_seizure_date_idx" ON "properties"("seizure_date");

-- CreateIndex
CREATE INDEX "media_files_entity_type_entity_id_idx" ON "media_files"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "property_images_property_id_sort_order_idx" ON "property_images"("property_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "property_images_property_id_media_file_id_key" ON "property_images"("property_id", "media_file_id");

-- CreateIndex
CREATE INDEX "custody_logs_property_id_movement_timestamp_idx" ON "custody_logs"("property_id", "movement_timestamp" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "disposals_property_id_key" ON "disposals"("property_id");

-- CreateIndex
CREATE INDEX "transfer_requests_from_officer_id_status_created_at_idx" ON "transfer_requests"("from_officer_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "transfer_requests_to_officer_id_status_created_at_idx" ON "transfer_requests"("to_officer_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "transfer_request_items_transfer_request_id_idx" ON "transfer_request_items"("transfer_request_id");

-- CreateIndex
CREATE INDEX "transfer_request_items_case_id_status_idx" ON "transfer_request_items"("case_id", "status");

-- CreateIndex
CREATE INDEX "transfer_request_items_property_id_status_idx" ON "transfer_request_items"("property_id", "status");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_police_station_id_fkey" FOREIGN KEY ("police_station_id") REFERENCES "police_stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_police_station_id_fkey" FOREIGN KEY ("police_station_id") REFERENCES "police_stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_reporting_officer_id_fkey" FOREIGN KEY ("reporting_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_reported_officer_id_fkey" FOREIGN KEY ("reported_officer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_police_station_id_fkey" FOREIGN KEY ("police_station_id") REFERENCES "police_stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_seizing_officer_id_fkey" FOREIGN KEY ("seizing_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_current_officer_id_fkey" FOREIGN KEY ("current_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_images" ADD CONSTRAINT "property_images_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_images" ADD CONSTRAINT "property_images_media_file_id_fkey" FOREIGN KEY ("media_file_id") REFERENCES "media_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_logs" ADD CONSTRAINT "custody_logs_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custody_logs" ADD CONSTRAINT "custody_logs_handler_user_id_fkey" FOREIGN KEY ("handler_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposals" ADD CONSTRAINT "disposals_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposals" ADD CONSTRAINT "disposals_disposal_photo_file_id_fkey" FOREIGN KEY ("disposal_photo_file_id") REFERENCES "media_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposals" ADD CONSTRAINT "disposals_court_order_pdf_file_id_fkey" FOREIGN KEY ("court_order_pdf_file_id") REFERENCES "media_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposals" ADD CONSTRAINT "disposals_handled_by_fkey" FOREIGN KEY ("handled_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_requests" ADD CONSTRAINT "transfer_requests_from_officer_id_fkey" FOREIGN KEY ("from_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_requests" ADD CONSTRAINT "transfer_requests_to_officer_id_fkey" FOREIGN KEY ("to_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_request_items" ADD CONSTRAINT "transfer_request_items_transfer_request_id_fkey" FOREIGN KEY ("transfer_request_id") REFERENCES "transfer_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_request_items" ADD CONSTRAINT "transfer_request_items_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_request_items" ADD CONSTRAINT "transfer_request_items_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =========================================================================
-- PostgreSQL Hardening: CHECK Constraints, GIN/Trigram/Partial Indexes,
-- and Append-Only Evidentiary Immutability Trigger on custody_logs
-- =========================================================================

-- Cases constraints & indexes
ALTER TABLE "cases" ADD CONSTRAINT "cases_act_and_law_nonempty" CHECK (cardinality("act_and_law") > 0);
ALTER TABLE "cases" ADD CONSTRAINT "cases_section_nonempty" CHECK (cardinality("section") > 0);
CREATE INDEX "idx_cases_pending_alerts" ON "cases" ("created_at") WHERE "status" = 'PENDING';
CREATE INDEX "idx_cases_act_and_law_gin" ON "cases" USING GIN ("act_and_law");
CREATE INDEX "idx_cases_section_gin" ON "cases" USING GIN ("section");
CREATE INDEX "idx_cases_case_number_trgm" ON "cases" USING GIN ("case_number" gin_trgm_ops);
CREATE INDEX "idx_cases_crime_number_trgm" ON "cases" USING GIN ("crime_number" gin_trgm_ops);
CREATE INDEX "idx_cases_io_name_trgm" ON "cases" USING GIN ("investigating_officer_name" gin_trgm_ops);

-- Properties constraints & indexes
ALTER TABLE "properties" ADD CONSTRAINT "properties_quantity_nonnegative" CHECK ("quantity" >= 0);
CREATE UNIQUE INDEX "idx_properties_case_serial_unique" ON "properties" ("case_id", "serial_number") WHERE "serial_number" IS NOT NULL;
CREATE INDEX "idx_properties_unclaimed" ON "properties" ("police_station_id", "created_at" DESC) WHERE "case_id" IS NULL;
CREATE INDEX "idx_properties_tag_trgm" ON "properties" USING GIN ("property_tag" gin_trgm_ops);
CREATE INDEX "idx_properties_nature_trgm" ON "properties" USING GIN ("nature_of_property" gin_trgm_ops);

-- Users trigram indexes for 300k+ officer typeahead search
CREATE INDEX "idx_users_full_name_trgm" ON "users" USING GIN ("full_name" gin_trgm_ops);
CREATE INDEX "idx_users_officer_id_trgm" ON "users" USING GIN ("officer_id" gin_trgm_ops);
CREATE INDEX "idx_users_username_trgm" ON "users" USING GIN ("username" gin_trgm_ops);

-- Transfer request item integrity & duplicate PENDING guard
ALTER TABLE "transfer_request_items" ADD CONSTRAINT "transfer_item_xor_ref" CHECK (
  ("item_type" = 'CASE' AND "case_id" IS NOT NULL AND "property_id" IS NULL) OR
  ("item_type" = 'PROPERTY' AND "property_id" IS NOT NULL AND "case_id" IS NULL)
);
CREATE UNIQUE INDEX "idx_transfer_item_pending_case_unique" ON "transfer_request_items" ("case_id") WHERE "status" = 'PENDING' AND "case_id" IS NOT NULL;
CREATE UNIQUE INDEX "idx_transfer_item_pending_property_unique" ON "transfer_request_items" ("property_id") WHERE "status" = 'PENDING' AND "property_id" IS NOT NULL;

-- Append-only immutability trigger on custody_logs (Bharatiya Sakshya Adhiniyam Sec 63)
CREATE OR REPLACE FUNCTION prevent_custody_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'custody_logs is append-only; UPDATE and DELETE are strictly prohibited';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_custody_logs_immutable
BEFORE UPDATE OR DELETE ON "custody_logs"
FOR EACH ROW
EXECUTE FUNCTION prevent_custody_log_mutation();
