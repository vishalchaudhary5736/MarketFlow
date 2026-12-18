import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { RpcExceptionFilter } from './common/rpc-exception.filter';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: 'auth-service',
          brokers: [process.env.KAFKA_BROKER!],
        },
        consumer: {
          groupId: 'auth-service-consumer',
        },
        subscribe: {
          fromBeginning: true,
        },
      },
    },
  );
  app.useGlobalFilters(new RpcExceptionFilter());

  await app.listen();
}
bootstrap();
