import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AuthController } from './Auth/auth.controller';
import { SharedModule } from '../shared/shared.module';
import { AuthClientService } from './Auth/auth-client.service';
import { UsersController } from './User/user.controller';
import { UserClientService } from './User/user-client.service';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'AUTH_SERVICE',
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
    SharedModule,
  ],
  controllers: [AuthController, UsersController],
  providers: [AuthClientService, UserClientService],
})
export class AuthModule {}
