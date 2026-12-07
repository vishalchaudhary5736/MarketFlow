import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.createMicroservice(AppModule, {
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'payment-service',
        brokers: [process.env.KAFKA_BROKER!],
      },
      consumer: {
        groupId: 'payment-service-consumer',
      },
      subscribe: {
        fromBeginning: true,
      },
    },
  });

  await app.listen();
}
bootstrap();
