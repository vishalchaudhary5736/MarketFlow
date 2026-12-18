import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../../shared/jwtGuard/roles.guard';
import { AuthGaurd } from '../../shared/jwtGuard/auth.gaurd';
import { AdminAuthService } from './admin-auth.client';
import { AdminLogin } from './dto/login.dto';
import type { Request, Response } from 'express';
import { Public } from '../../shared/jwtGuard/dto/public.decorator';
import type { extendRequest } from '../../../common/utils/types';
import { LogoutDto } from './dto/logout.dto';
import { ChangePassword } from './dto/change-password.dto';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminauthClient: AdminAuthService) {}

  @Public()
  @Post('login')
  async login(
    @Body() dto: AdminLogin,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.adminauthClient.login(dto, res);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(
    @Req() req: extendRequest,
    @Body() dto: LogoutDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.adminauthClient.logout(req.user, dto, res);
  }

  @Public()
  @Post('register')
  async register(@Body() dto: AdminLogin) {
    return this.adminauthClient.register(dto);
  }

  @Get('me')
  async me(@Req() req: extendRequest) {
    return this.adminauthClient.me(req.user.sub);
  }

  @Post('change-password')
  async changePassword(@Req() req: extendRequest, @Body() dto: ChangePassword) {
    return this.adminauthClient.changePassword(req.user.sub, dto);
  }
}
