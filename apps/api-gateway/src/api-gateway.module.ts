import { Module } from '@nestjs/common';
import { PaymentModule } from './modules/payment/payment.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';

@Module({
  imports: [PaymentModule, AuthModule, CatalogModule],
})
export class ApiGatewayModule {}
