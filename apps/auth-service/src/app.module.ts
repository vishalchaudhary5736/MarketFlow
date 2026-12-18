import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { CustomerModule } from './Customer/customer.module';
import { AdminAuthModule } from './admin/admin.module';

@Module({
  imports: [UsersModule, CustomerModule, AdminAuthModule],
})
export class AppModule {}
