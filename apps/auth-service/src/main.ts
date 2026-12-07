import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AuthServiceModule } from './auth-service.module';
import { RpcExceptionFilter } from './common/rpc-exception.filter';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AuthServiceModule,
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

  // app.useGlobalPipes(
  //   new ValidationPipe({
  //     whitelist: true,
  //     forbidNonWhitelisted: true,
  //     transform: true,
  //     exceptionFactory: validationExceptionFactory,
  //   }),
  // );
  // app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)));
  // app.useGlobalFilters(new AllExceptionsFilter());
  // app.use(cookieParser());
  // app.enableCors({
  //   origin: ['http://localhost:5173', 'http://localhost:5174'],
  //   // Lets the browser store and send the httpOnly refresh-token cookie.
  //   credentials: true,
  // });

  // await app.listen(process.env.AUTH_SERVICE_PORT ?? 3001);
}
bootstrap();
