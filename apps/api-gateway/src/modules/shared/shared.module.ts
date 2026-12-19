import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { AuthGaurd } from './jwtGuard/auth.gaurd';
import { RolesGuard } from './jwtGuard/roles.guard';
import { AuthKafkaModule } from './authKafka/auth-kafka.module';
import { CatalogKafkaModule } from './catalogKafka/catalog.module';
import { PaymentKafkaModule } from './paymentKafka/payment.module';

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
    AuthKafkaModule,
    CatalogKafkaModule,
    PaymentKafkaModule,
  ],
  providers: [AuthGaurd, RolesGuard],
  exports: [
    AuthGaurd,
    RolesGuard,
    JwtModule,
    AuthKafkaModule,
    CatalogKafkaModule,
    PaymentKafkaModule,
  ],
})
export class SharedModule {}
