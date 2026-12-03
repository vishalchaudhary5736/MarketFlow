import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import type { Response } from 'express';
import { TwoFaService } from './two.factor.service';
import type { adminPRequest } from '../shared/shared.types';
import { AdminLogin } from './dto/admin-login.dto';
import { LogoutDto } from './dto/logout.dto';
import { TwoFaCodeDto } from './dto/two-fa-code.dto';
import { TwoFaRecoveryDto } from './dto/2fa-recovery.dto';
import { MessagePattern, Payload } from '@nestjs/microservices';

const STRICT_LIMIT = { default: { limit: 5, ttl: 60_000 } };

@Controller('admin')
// @UseGuards(ThrottlerGuard)
export class AdminAuthcontroller {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFaService: TwoFaService,
  ) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle(STRICT_LIMIT)
  loginAdmin(
    @Body() dto: AdminLogin,
    @Res({ passthrough: true }) res: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.adminLogin(dto, userAgent, res);
  }

  // @TwoFactorStep('2fa_setup')
  @Post('auth/2fa/setup')
  @HttpCode(HttpStatus.OK)
  twofaSetup(@Req() req) {
    return this.twoFaService.twoFaSetup(req.user.sub);
  }

  // @TwoFactorStep('2fa_setup')
  @Post('auth/2fa/setup-confirm')
  @HttpCode(HttpStatus.OK)
  @Throttle(STRICT_LIMIT)
  twofaConfirmSetup(
    @Req() req,
    @Body() dto: TwoFaCodeDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.twoFaService.confirmSetup(
      req.user.sub,
      dto.code,
      userAgent,
      res,
    );
  }

  // @TwoFactorStep('2fa_verify')
  @Post('auth/2fa/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle(STRICT_LIMIT)
  twofaVerify(
    @Req() req,
    @Body() dto: TwoFaCodeDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.twoFaService.verifyLogin(
      req.user.sub,
      dto.code,
      userAgent,
      res,
    );
  }

  // @TwoFactorStep('2fa_verify')
  @Post('auth/2fa/recovery')
  @Throttle(STRICT_LIMIT)
  twoFaRecovery(
    @Req() req,
    @Body() dto: TwoFaRecoveryDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.twoFaService.recoveryLogin(
      req.user.sub,
      dto.code,
      res,
      userAgent,
    );
  }

  @Post('auth/2fa/reset')
  async resetTwoFactor(@Req() req) {
    return this.twoFaService.resetTwoFactor(req.user.sub);
  }

  @MessagePattern('auth.admin-logout')
  logout(@Payload() dto: LogoutDto) {
    return this.authService.logout(dto);
  }
}
