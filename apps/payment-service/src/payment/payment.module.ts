import { Module } from '@nestjs/common';
import { StripeModule } from '../stripe/stripe.module';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { SharedModule } from '../shared/shared.module';

@Module({
  imports: [SharedModule],
  providers: [PaymentService],
  controllers: [PaymentController],
})
export class PaymentModule {}
