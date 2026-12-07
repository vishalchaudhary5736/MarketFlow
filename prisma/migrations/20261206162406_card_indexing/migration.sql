-- CreateIndex
CREATE INDEX "PaymentMethod_user_id_status_type_idx" ON "PaymentMethod"("user_id", "status", "type");
