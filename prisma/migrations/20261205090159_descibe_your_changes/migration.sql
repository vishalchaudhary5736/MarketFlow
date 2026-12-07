-- CreateEnum
CREATE TYPE "PaymentMethodType" AS ENUM ('CARD', 'US_BANK_ACCOUNT');

-- CreateEnum
CREATE TYPE "PaymentMethodStatus" AS ENUM ('PENDING', 'ACTIVE', 'FAILED', 'REMOVED');

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "stipe_payment_method" TEXT NOT NULL,
    "stripe_customer_id" TEXT NOT NULL,
    "stripe_setup_intent_id" TEXT NOT NULL,
    "type" "PaymentMethodType" NOT NULL,
    "status" "PaymentMethodStatus" NOT NULL,
    "is_default" BOOLEAN NOT NULL,
    "last_digit" TEXT NOT NULL,
    "holder_name" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "exp_month" INTEGER NOT NULL,
    "exp_year" INTEGER NOT NULL,
    "funding" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_type" TEXT NOT NULL,
    "account_holder_type" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethod_stipe_payment_method_key" ON "PaymentMethod"("stipe_payment_method");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_status_idx" ON "PaymentMethod"("user_id", "status");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_type_idx" ON "PaymentMethod"("user_id", "type");

-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_fingerprint_idx" ON "PaymentMethod"("user_id", "fingerprint");

-- CreateIndex
CREATE INDEX "PaymentMethod_fingerprint_idx" ON "PaymentMethod"("fingerprint");
