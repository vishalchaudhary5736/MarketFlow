import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { PaymentKafkaService } from './payment.client';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'PAYMENT_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'api-gateway-payment',
            brokers: (process.env.KAFKA_BROKER || 'kafka:9092').split(','),
          },
          consumer: {
            groupId: 'api-gateway-payment-consumer',
          },
        },
      },
    ]),
  ],
  providers: [PaymentKafkaService],
  exports: [PaymentKafkaService],
})
export class PaymentKafkaModule {}
