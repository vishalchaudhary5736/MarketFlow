/*
  Warnings:

  - A unique constraint covering the columns `[email,role,status,account_type]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "User_email_role_status_account_type_key" ON "User"("email", "role", "status", "account_type");
