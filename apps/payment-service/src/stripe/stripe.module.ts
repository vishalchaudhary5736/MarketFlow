import { Module } from '@nestjs/common';
import { StripeService } from './stipe.service';
import { PrismaModule } from '../prisma/prisma.module';
import { SharedModule } from '../shared/shared.module';
import { StripeController } from './stripe.controller';

@Module({
  imports: [SharedModule],
  providers: [StripeService],
  controllers: [StripeController],
})
export class StripeModule {}
