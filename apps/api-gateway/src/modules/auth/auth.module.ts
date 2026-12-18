import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AuthController } from './Auth/auth.controller';
import { SharedModule } from '../shared/shared.module';
import { AuthClientService } from './Auth/auth-client.service';
import { UsersController } from './User/user.controller';
import { UserClientService } from './User/user-client.service';
import { AdminAuthService } from './AdminAuth/admin-auth.client';
import { AdminAuthController } from './AdminAuth/admin-auth.controller';
import { TwoFaController } from './TwoFaSetup/admin-2fa.controller';
import { TwoFaService } from './TwoFaSetup/admin-2fa.client';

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
  controllers: [
    AuthController,
    UsersController,
    AdminAuthController,
    TwoFaController,
  ],
  providers: [
    AuthClientService,
    UserClientService,
    AdminAuthService,
    TwoFaService,
  ],
})
export class AuthModule {}
