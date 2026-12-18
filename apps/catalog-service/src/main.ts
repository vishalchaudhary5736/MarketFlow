import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { CatalogServiceModule } from './catalog-service.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { RpcExceptionFilter } from './common/rpc-exception.filter';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    CatalogServiceModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: 'catalog-service',
          brokers: [process.env.KAFKA_BROKER!],
        },
        consumer: {
          groupId: 'catalog-service-consumer',
        },
        subscribe: {
          fromBeginning: true,
        },
      },
    },
  );
  app.enableShutdownHooks();
  app.useGlobalFilters(new RpcExceptionFilter());

  await app.listen();
}
bootstrap();
