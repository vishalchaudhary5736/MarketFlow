/*
  Warnings:

  - A unique constraint covering the columns `[email,role,status]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "user_addresses" ALTER COLUMN "address_line_2" DROP NOT NULL;

-- CreateTable
CREATE TABLE "AccountAnalytics" (
    "id" UUID NOT NULL,
    "total_customer" BIGINT NOT NULL,
    "active_customer" BIGINT NOT NULL,
    "deactivated_customer" BIGINT NOT NULL,
    "blocked_customer" BIGINT NOT NULL,

    CONSTRAINT "AccountAnalytics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_role_status_key" ON "User"("email", "role", "status");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_status_idx" ON "user_addresses"("user_id", "status");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_status_address_type_idx" ON "user_addresses"("user_id", "status", "address_type");
