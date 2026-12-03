import { Module } from '@nestjs/common';
import { PaymentModule } from './modules/payment/payment.module';
import { AuthModule } from './modules/auth/auth.module';

@Module({
  imports: [PaymentModule, AuthModule],
})
export class ApiGatewayModule {}
