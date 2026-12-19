-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateEnum
CREATE TYPE "ADDRESS_TYPE" AS ENUM ('HOME', 'WORK', 'OTHER');

-- CreateEnum
CREATE TYPE "ADDRESS_STATUS" AS ENUM ('ACTIVE', 'REMOVED');

-- CreateTable
CREATE TABLE "user_addresses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" TEXT NOT NULL,
    "mobile_number" TEXT NOT NULL,
    "pin_code" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "address_line_1" TEXT,
    "address_line_2" TEXT NOT NULL,
    "landmark" TEXT,
    "address_type" "ADDRESS_TYPE" NOT NULL DEFAULT 'HOME',
    "longitude" DOUBLE PRECISION NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "location" geography (Point, 4326),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "status" "ADDRESS_STATUS" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_addresses_user_id_idx" ON "user_addresses" ("user_id");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_is_default_idx" ON "user_addresses" ("user_id", "is_default");

-- CreateIndex
CREATE INDEX "user_addresses_location_idx" ON "user_addresses" USING GIST ("location");