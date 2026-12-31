-- Add JIMMENAMA to disposal_type enum
ALTER TYPE "disposal_type" ADD VALUE IF NOT EXISTS 'JIMMENAMA';

-- Add Jimmenama receiver details to disposals
ALTER TABLE "disposals"
  ADD COLUMN IF NOT EXISTS "receiver_name" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "receiver_mobile" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "receiver_aadhaar" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "receiver_address" TEXT;

-- Add optional GD Number to transfer_requests
ALTER TABLE "transfer_requests"
  ADD COLUMN IF NOT EXISTS "gd_number" VARCHAR(64);
