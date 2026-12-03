import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { AuthGaurd } from './jwtGuard/auth.gaurd';
import { RolesGuard } from './jwtGuard/roles.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
      cache: true,
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: config.get<JwtSignOptions['expiresIn']>(
            'JWT_ACCESS_TTL',
            '15m',
          ),
        },
      }),
    }),
  ],
  providers: [AuthGaurd, RolesGuard],
  exports: [AuthGaurd, RolesGuard, JwtModule],
})
export class SharedModule {}
