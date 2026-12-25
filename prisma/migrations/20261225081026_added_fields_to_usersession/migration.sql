-- AlterTable
ALTER TABLE "UserSessions" ADD COLUMN     "device_model" TEXT,
ADD COLUMN     "device_type" TEXT,
ADD COLUMN     "os" TEXT,
ADD COLUMN     "os_version" TEXT,
ADD COLUMN     "platform_version" TEXT;
