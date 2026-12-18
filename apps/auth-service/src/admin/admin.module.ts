import { Module } from '@nestjs/common';
import { SharedModule } from '../shared/shared.module';
import { AdminAuthService } from './admin.service';
import { AdminAuthcontroller } from './admin.controller';
import { TwoFaService } from './admin-2fa.service';

@Module({
  imports: [SharedModule],
  providers: [AdminAuthService, TwoFaService],
  controllers: [AdminAuthcontroller],
})
export class AdminAuthModule {
  constructor() {}
}
