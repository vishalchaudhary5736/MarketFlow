import { Module } from '@nestjs/common';

import { StripeModule } from '../stripe/stripe.module';
import { WebhookService } from './webhook.service';
import { WebhookController } from './webhook.controller';
import { SharedModule } from '../shared/shared.module';

@Module({
  imports: [SharedModule],
  controllers: [WebhookController],
  providers: [WebhookService],
})
export class WebhookModule {}
