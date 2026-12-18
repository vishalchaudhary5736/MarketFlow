import { Module } from '@nestjs/common';
import { SharedService } from './shared.service';
import { ConfigModule } from '@nestjs/config';
import { join } from 'path';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ClientsModule, Transport } from '@nestjs/microservices';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(process.cwd(), '.env'),
      cache: true,
    }),
    PrismaModule,
    ClientsModule.register([
      {
        name: 'CATALOG_KAFKA_PRODUCER',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'catagory-service',
            brokers: (process.env.KAFKA_BROKER || 'kafka:9092').split(','),
          },
          consumer: {
            groupId: 'catagory-service-consumer',
          },
        },
      },
    ]),
  ],
  providers: [SharedService],
  exports: [SharedService, PrismaModule],
})
export class SharedModule {}
