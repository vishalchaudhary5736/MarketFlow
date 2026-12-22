-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'SELLER', 'ADMIN', 'SUB_ADMIN');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('Male', 'Female');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'BLOCKED', 'DELETED');

-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('CARD', 'US_BANK_ACCOUNT');

-- CreateEnum
CREATE TYPE "PaymentMethodStatus" AS ENUM ('PENDING', 'ACTIVE', 'FAILED', 'REMOVED');

-- CreateEnum
CREATE TYPE "ADDRESS_TYPE" AS ENUM ('HOME', 'WORK', 'OTHER');

-- CreateEnum
CREATE TYPE "ADDRESS_STATUS" AS ENUM ('ACTIVE', 'REMOVED');

-- CreateEnum
CREATE TYPE "SESSION_STATUS" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "mobileNumber" VARCHAR(15),
    "is_mobile_verified" BOOLEAN NOT NULL DEFAULT false,
    "countryCode" VARCHAR(5),
    "dob" DATE,
    "gender" "Gender",
    "agree_terms" BOOLEAN NOT NULL DEFAULT false,
    "phone_verified_at" TIMESTAMPTZ(3),
    "password_hash" VARCHAR(255) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "avatar_url" TEXT,
    "is_profile_skip" BOOLEAN NOT NULL DEFAULT false,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "status" "UserStatus" NOT NULL DEFAULT 'INACTIVE',
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "is_subadmin" BOOLEAN NOT NULL DEFAULT false,
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "two_factor_secret" TEXT,
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "last_online" TIMESTAMP(3),
    "two_factor_setup_completed" BOOLEAN NOT NULL DEFAULT false,
    "total_orders" INTEGER NOT NULL DEFAULT 0,
    "total_spent" BIGINT NOT NULL DEFAULT 0,
    "last_order" TIMESTAMP(3),
    "stripeCustomerId" TEXT,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecoveryCode" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RecoveryCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "stipe_payment_method" TEXT NOT NULL,
    "stripe_customer_id" TEXT NOT NULL,
    "stripe_setup_intent_id" TEXT NOT NULL,
    "type" "PaymentMethodType" NOT NULL,
    "status" "PaymentMethodStatus" NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "last_digit" TEXT NOT NULL,
    "holder_name" TEXT,
    "fingerprint" TEXT NOT NULL,
    "brand" TEXT,
    "exp_month" INTEGER,
    "exp_year" INTEGER,
    "funding" TEXT,
    "billingCountry" TEXT,
    "bank_name" TEXT,
    "account_type" TEXT,
    "account_holder_type" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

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
    "address_line_2" TEXT,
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

-- CreateTable
CREATE TABLE "AccountAnalytics" (
    "id" UUID NOT NULL,
    "total_customer" BIGINT NOT NULL,
    "active_customer" BIGINT NOT NULL,
    "deactivated_customer" BIGINT NOT NULL,
    "blocked_customer" BIGINT NOT NULL,
    CONSTRAINT "AccountAnalytics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSessions" (
    "id" UUID NOT NULL,
    "session_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "user_agent" TEXT,
    "platform" TEXT,
    "language" TEXT,
    "status" "SESSION_STATUS" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserSessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User" ("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_role_key" ON "User" ("email", "role");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_role_status_key" ON "User" ("email", "role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "User_countryCode_mobileNumber_role_key" ON "User" (
    "countryCode",
    "mobileNumber",
    "role"
);

-- CreateIndex
CREATE INDEX "RecoveryCode_user_id_idx" ON "RecoveryCode" ("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethod_stipe_payment_method_key" ON "PaymentMethod" ("stipe_payment_method");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_status_idx" ON "PaymentMethod" ("user_id", "status");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_status_type_idx" ON "PaymentMethod" ("user_id", "status", "type");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_type_idx" ON "PaymentMethod" ("user_id", "type");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_fingerprint_idx" ON "PaymentMethod" ("user_id", "fingerprint");

-- CreateIndex
CREATE INDEX "PaymentMethod_fingerprint_idx" ON "PaymentMethod" ("fingerprint");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_idx" ON "user_addresses" ("user_id");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_is_default_idx" ON "user_addresses" ("user_id", "is_default");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_status_idx" ON "user_addresses" ("user_id", "status");

-- CreateIndex
CREATE INDEX "user_addresses_user_id_status_address_type_idx" ON "user_addresses" (
    "user_id",
    "status",
    "address_type"
);

-- CreateIndex
CREATE INDEX "user_addresses_location_idx" ON "user_addresses" USING GIST ("location");

-- CreateIndex
CREATE UNIQUE INDEX "UserSessions_session_id_key" ON "UserSessions" ("session_id");

-- CreateIndex
CREATE INDEX "UserSessions_user_id_idx" ON "UserSessions" ("user_id");

-- CreateIndex
CREATE INDEX "UserSessions_user_id_status_idx" ON "UserSessions" ("user_id", "status");

-- CreateIndex
CREATE INDEX "UserSessions_user_id_session_id_idx" ON "UserSessions" ("user_id", "session_id");

-- AddForeignKey
ALTER TABLE "RecoveryCode"
ADD CONSTRAINT "RecoveryCode_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE;