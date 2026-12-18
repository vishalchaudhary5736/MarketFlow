import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { SharedModule } from '../shared/shared.module';
import { CatalogController } from './catalog.controller';
import { CatalogClientService } from './catalog-client.service';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'CATALOG_SERVICE',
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
    SharedModule,
  ],
  controllers: [CatalogController],
  providers: [CatalogClientService],
})
export class CatalogModule {}
