import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { LogoutDto } from './dto/logout.dto';
import { AdminAuthService } from './admin.service';
import { LoginDto } from './dto/login.dto';
import { TwoFaService } from './admin-2fa.service';
import { TwoFaCodeDto } from './dto/two-fa-code';
import type { CustomerListType } from './types/customers-list';
import { DeactivateAccountDto } from './dto/account-status-update.dto';

@Controller()
export class AdminAuthcontroller {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly twoFaService: TwoFaService,
  ) {}

  @MessagePattern('admin.auth.register')
  register(@Payload() dto: LoginDto) {
    return this.adminAuthService.register(dto);
  }

  @MessagePattern('admin.auth.login')
  login(@Payload() dto: LoginDto) {
    return this.adminAuthService.login(dto);
  }

  @MessagePattern('admin.auth.logout')
  logout(@Payload() dto: LogoutDto) {
    return this.adminAuthService.logout(dto);
  }

  @MessagePattern('admin.auth.twoFaSetup')
  twoFaSetup(@Payload() dto: { userId: string }) {
    return this.twoFaService.twoFaSetup(dto);
  }

  @MessagePattern('admin.auth.twoFaConfirm')
  twoFaSetupConfirm(
    @Payload()
    dto: {
      userId: string;
      code: string;
      userAgent: string | null;
      platform: string | null;
      language: string | null;
    },
  ) {
    return this.twoFaService.twoFaSetupConfirm(dto);
  }

  @MessagePattern('admin.auth.disableTwoFa')
  disableTwoFa(
    @Payload() dto: { userId: string; code: string; password: string },
  ) {
    return this.twoFaService.disableTwoFa(dto);
  }

  @MessagePattern('admin.auth.verify2Fa')
  verifyTwoFa(
    @Payload()
    dto: {
      userId: string;
      code: string;
      userAgent: string | null;
      platform: string | null;
      language: string | null;
    },
  ) {
    return this.twoFaService.verifyTwoFa(dto);
  }

  @MessagePattern('admin.auth.me')
  me(@Payload() dto: { userId: string }) {
    return this.twoFaService.me(dto);
  }

  @MessagePattern('admin.twofa.generateRecoverycode')
  generateRecoveryCodes(@Payload() dto: { userId: string; password: string }) {
    return this.twoFaService.generateRecoveryCodes(dto);
  }

  @MessagePattern('admin.auth.changePassword')
  changePassword(
    @Payload() dto: { oldPassword: string; password: string; userId: string },
  ) {
    return this.twoFaService.changePassword(dto);
  }

  @MessagePattern('admin.dashboard.customers')
  customers(
    @Payload()
    dto: CustomerListType,
  ) {
    return this.adminAuthService.customers(dto);
  }

  @MessagePattern('admin.dashboard.update-status')
  updateAccountStatus(
    @Payload()
    dto: DeactivateAccountDto,
  ) {
    return this.adminAuthService.updateAccountStatus(dto);
  }

  @MessagePattern('admin.dashboard.customer-detail')
  customerDetails(
    @Payload()
    dto: {
      id: string;
    },
  ) {
    return this.adminAuthService.customerDetails(dto);
  }

  @MessagePattern('admin.dashboard.customer-sign-out')
  signOut(
    @Payload()
    dto: {
      id: string;
    },
  ) {
    return this.adminAuthService.signOut(dto);
  }

  @MessagePattern('admin.dashboard.revoke-session')
  revokeSession(
    @Payload()
    dto: {
      userId: string;
      sessionId: string;
    },
  ) {
    return this.adminAuthService.revokeSession(dto);
  }
}
