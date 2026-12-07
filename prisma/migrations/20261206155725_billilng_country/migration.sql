/*
  Warnings:

  - You are about to drop the column `country` on the `PaymentMethod` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "PaymentMethod" DROP COLUMN "country",
ADD COLUMN     "billingCountry" TEXT;
