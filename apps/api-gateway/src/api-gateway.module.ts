import { Module } from '@nestjs/common';
import { PaymentModule } from './modules/payment/payment.module';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';

@Module({
  imports: [PaymentModule, AuthModule, AdminModule],
})
export class ApiGatewayModule {}
