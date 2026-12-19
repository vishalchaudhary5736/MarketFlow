import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { CatalogKafkaService } from './catalog.client';
import { KAFKA_SERVICE } from '../../../common/utils/constant';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: KAFKA_SERVICE.CATALOG_SERVICE,
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'api-gateway-catalog',
            brokers: (process.env.KAFKA_BROKER || 'kafka:9092').split(','),
          },
          consumer: {
            groupId: 'api-gateway-catalog-consumer',
          },
        },
      },
    ]),
  ],
  providers: [CatalogKafkaService],
  exports: [CatalogKafkaService],
})
export class CatalogKafkaModule {}
