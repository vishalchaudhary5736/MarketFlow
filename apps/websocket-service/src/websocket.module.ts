import { Module } from '@nestjs/common';
import { SocketModule } from './modules/socket/socket.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<JwtSignOptions['secret']>('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: config.get<JwtSignOptions['expiresIn']>(
            'CUSTOMER_JWT_EXPIRY',
            '15m',
          ),
        },
      }),
    }),
    SocketModule,
  ],
})
export class WebsocketModule {}
