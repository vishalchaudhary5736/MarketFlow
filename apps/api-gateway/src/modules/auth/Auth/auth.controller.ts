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
import { CustomerRegisterDto } from '../../../common/dto/customer-register.dto';
import { AuthClientService } from './auth-client.service';
import { LoginDto } from '../../../common/dto/login.dto';
import type { Request, Response } from 'express';
import type { extendRequest } from '../../../common/utils/types';
import { LogoutDto } from '../../../common/dto/logout.dto';
import { RolesGuard } from '../../shared/jwtGuard/roles.guard';
import { AuthGaurd } from '../../shared/jwtGuard/auth.gaurd';
import { Public } from '../../shared/jwtGuard/dto/public.decorator';
import { VerifyOtpDto } from '../../../common/dto/verify-otp.dto';
import { ResendOtpDto } from '../../../common/dto/resend-otp.dto';
import { ForgotPasswordDto } from '../../../common/dto/forgot-password.dto';
import { VerifyResetOtpDto } from '../../../common/dto/verify-reset-otp.dto';
import { ResetPasswordDto } from '../../../common/dto/reset-password.dto';
import { GoogleDto } from './dto/google.dto';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authClient: AuthClientService) {}

  @Public()
  @Post('register')
  registerCustomer(@Body() dto: CustomerRegisterDto) {
    return this.authClient.register(dto);
  }

  @Public()
  @Get('get-to-know')
  getToKnow() {
    console.log('data::::::::::::');
    return { success: true, message: 'API Gateway is working' };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Headers() remaining: any,
  ) {
    return this.authClient.login(dto, res, remaining);
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  google(
    @Body() dto: GoogleDto,
    @Res({ passthrough: true }) res: Response,
    @Headers() remaining: any,
  ) {
    return this.authClient.google(dto, res, remaining);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(
    @Req() req: extendRequest,
    @Body() dto: LogoutDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.authClient.logout(req.user, dto, res);
  }

  @Public()
  @Post('verify-otp')
  verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Res({ passthrough: true }) res: Response,
    @Headers() headerData: any,
  ) {
    return this.authClient.verifyOtp(dto, res, headerData);
  }

  @Public()
  @Post('resend-otp')
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authClient.resendOtp(dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authClient.forgotPassword(dto);
  }

  @Public()
  @Post('verify-reset-otp')
  @HttpCode(HttpStatus.OK)
  verifyResetOtp(@Body() dto: VerifyResetOtpDto) {
    return this.authClient.verifyPasswordResetOtp(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authClient.resetPassword(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    console.log('refresh Token=>', req?.cookies?.refreshToken);
    return this.authClient.refresh(
      req.cookies?.refreshToken as string | undefined,
      res,
      userAgent,
    );
  }
}
