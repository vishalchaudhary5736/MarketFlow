import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AuthKafkaService } from './auth-kafka.service';
import { KAFKA_SERVICE } from '../../../common/utils/constant';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: KAFKA_SERVICE.AUTH_SERVICE,
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'api-gateway-auth',
            brokers: (process.env.KAFKA_BROKER || 'kafka:9092').split(','),
          },
          consumer: {
            groupId: 'api-gateway-auth-consumer',
          },
        },
      },
    ]),
  ],
  providers: [AuthKafkaService],
  exports: [AuthKafkaService],
})
export class AuthKafkaModule {}
