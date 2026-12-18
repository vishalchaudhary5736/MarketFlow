import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { TwoFaService } from './admin-2fa.client';
import type { Response } from 'express';
import { Roles } from '../../shared/jwtGuard/dto/roles.decorator';
import { type extendTwoFaRequest, UserRole } from '../../../common/utils/types';
import { TwoFactorStep } from '../../shared/jwtGuard/dto/two.factor.decorator';
import { TokenPurpose } from '../../../common/utils/enum';
import { AuthGaurd } from '../../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../../shared/jwtGuard/roles.guard';
import { TwoFaCodeDto } from './dto/two-fa-code.dto';
import { DisableTwoFa } from './dto/disable-2fa.dto';

@Controller('admin/twoFa')
@UseGuards(AuthGaurd, RolesGuard)
@Roles(UserRole.ADMIN)
export class TwoFaController {
  constructor(private readonly twoFaClient: TwoFaService) {}

  @TwoFactorStep(TokenPurpose.TWO_FA_SETUP, TokenPurpose.ACCESS)
  @Post('setup')
  @HttpCode(HttpStatus.OK)
  async setup(
    @Req() req: extendTwoFaRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.twoFaClient.setup(req.user.sub, res);
  }

  @TwoFactorStep(TokenPurpose.TWO_FA_SETUP, TokenPurpose.ACCESS)
  @Post('setup-confirm')
  @HttpCode(HttpStatus.OK)
  async setupConfirm(
    @Req() req: extendTwoFaRequest,
    @Body() dto: TwoFaCodeDto,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.twoFaClient.setupConfirm(req.user.sub, dto, userAgent);
  }

  @Post('disable-2fa')
  @HttpCode(HttpStatus.OK)
  async disable2fa(@Req() req: extendTwoFaRequest, @Body() dto: DisableTwoFa) {
    return this.twoFaClient.disable2fa(req.user.sub, dto);
  }

  @TwoFactorStep(TokenPurpose.TWO_FA_VERIFY)
  @Post('verify-2fa')
  @HttpCode(HttpStatus.OK)
  async verify2fa(
    @Req() req: extendTwoFaRequest,
    @Body() dto: TwoFaCodeDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.twoFaClient.verify2fa(req.user.sub, dto, res);
  }

  @Post('recovery-code')
  @HttpCode(HttpStatus.OK)
  async generateRecoverycode(
    @Req() req: extendTwoFaRequest,
    @Body() dto: { password: string },
  ) {
    return this.twoFaClient.generateRecoverycode(req.user.sub, dto);
  }
}
