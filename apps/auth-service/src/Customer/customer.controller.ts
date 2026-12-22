import { Controller } from '@nestjs/common';
import { CustomerRegisterDto } from './dto/customer-register.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { VerifyResetOtpDto } from './dto/verify-reset-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { LogoutDto } from './dto/logout.dto';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CustomerService } from './customer.service';
import { GoogleDto } from './dto/google.dto';

@Controller()
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @MessagePattern('auth.register')
  registerCustomer(@Payload() dto: CustomerRegisterDto) {
    return this.customerService.registerCustomer(dto);
  }

  @MessagePattern('auth.login')
  login(@Payload() dto: LoginDto) {
    return this.customerService.login(dto);
  }

  @MessagePattern('auth.google')
  google(@Payload() dto: GoogleDto) {
    return this.customerService.google(dto);
  }

  @MessagePattern('auth.logout')
  logout(@Payload() dto: LogoutDto) {
    return this.customerService.logout(dto);
  }

  @MessagePattern('auth.verify-otp')
  verifyOtp(@Payload() dto: VerifyOtpDto) {
    return this.customerService.verifyOtp(dto);
  }

  @MessagePattern('auth.resend-otp')
  resendOtp(@Payload() dto: ResendOtpDto) {
    return this.customerService.resendOtp(dto);
  }

  @MessagePattern('auth.forgot-password')
  forgotPassword(@Payload() dto: ForgotPasswordDto) {
    return this.customerService.forgotPassword(dto);
  }

  @MessagePattern('auth.verify-reset-otp')
  verifyResetOtp(@Payload() dto: VerifyResetOtpDto) {
    return this.customerService.verifyPasswordResetOtp(dto);
  }

  @MessagePattern('auth.reset-password')
  resetPassword(@Payload() dto: ResetPasswordDto) {
    return this.customerService.resetPassword(dto);
  }

  @MessagePattern('auth.refresh')
  refresh(@Payload() dto: { refreshToken: string; userAgent: string }) {
    return this.customerService.refresh(dto.refreshToken, dto.userAgent);
  }
}
