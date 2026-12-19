import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { SharedModule } from '../shared/shared.module';
import { PaymentClientService } from './payment-client.service';
import { PaymentController } from './payment.controller';

@Module({
  imports: [SharedModule],
  controllers: [PaymentController],
  providers: [PaymentClientService],
})
export class PaymentModule {}
