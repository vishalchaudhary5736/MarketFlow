import { Module } from '@nestjs/common';
import { StripeService } from './stipe.service';

@Module({
  providers: [StripeService],
  exports: [StripeService],
})
export class StripeModule {}
