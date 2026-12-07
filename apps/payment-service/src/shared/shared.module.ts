import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { PrismaModule } from '../prisma/prisma.module';
import { StripeConnect } from './stipe.connect';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'PAYMENT_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'payment-service',
            brokers: (process.env.KAFKA_BROKER || 'kafka:9092').split(','),
          },
          consumer: {
            groupId: 'payment-service-consumer',
          },
        },
      },
    ]),
    PrismaModule,
  ],
  providers: [StripeConnect],
  exports: [ClientsModule, PrismaModule, StripeConnect],
})
export class SharedModule {}
