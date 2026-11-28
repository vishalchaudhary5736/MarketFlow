import { Module } from '@nestjs/common';

import { StripeModule } from '../stripe/stripe.module';
import { WebhookService } from './webhook.service';
import { WebhookController } from './webhook.controller';

@Module({
  imports: [StripeModule],
  controllers: [WebhookController],
  providers: [WebhookService],
})
export class WebhookModule {}
