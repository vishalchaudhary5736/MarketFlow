import { Module } from '@nestjs/common';
import { SharedModule } from '../shared/shared.module';
import { CustomerService } from './customer.service';
import { CustomerController } from './customer.controller';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    SharedModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
  ],
  providers: [CustomerService],
  controllers: [CustomerController],
  exports: [CustomerService],
})
export class CustomerModule {}
