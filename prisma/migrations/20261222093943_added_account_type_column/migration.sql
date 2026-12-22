-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('GOOGLE', 'NORMAL');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "account_type" "AccountType" NOT NULL DEFAULT 'NORMAL';
