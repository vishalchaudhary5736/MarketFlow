import { NestFactory } from '@nestjs/core';
import { WebsocketModule } from './websocket.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.create(WebsocketModule);
  app.enableShutdownHooks();
  await app.listen(process.env.WEBSOCKET_GATEWAY ?? 3009, '0.0.0.0');
}
bootstrap();
