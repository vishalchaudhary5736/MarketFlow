import {
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { Request, Response } from 'express';
import { CustomerRegisterDto } from '../../../common/dto/customer-register.dto';
import { LoginDto } from '../../../common/dto/login.dto';
import { handleRpcError } from '../../../common/utils/rpc-error.utils';
import { JwtPayload } from '../../../common/utils/types';
import { LogoutDto } from '../../../common/dto/logout.dto';
import { VerifyOtpDto } from '../../../common/dto/verify-otp.dto';
import { ResendOtpDto } from '../../../common/dto/resend-otp.dto';
import { ForgotPasswordDto } from '../../../common/dto/forgot-password.dto';
import { VerifyResetOtpDto } from '../../../common/dto/verify-reset-otp.dto';
import { ResetPasswordDto } from '../../../common/dto/reset-password.dto';
import { AuthKafkaService } from '../../shared/authKafka/auth-kafka.service';
import { GoogleDto } from './dto/google.dto';
const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/auth',
});

@Injectable()
export class AuthClientService {
  private readonly logger = new Logger(AuthClientService.name);

  constructor(private readonly authClient: AuthKafkaService) {}

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...refreshCookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }

  async register(data: CustomerRegisterDto) {
    try {
      const result = await firstValueFrom(
        this.authClient.send('auth.register', data),
      );

      this.logger.log('REsult=', JSON.stringify(result));

      if (!result || result.success !== true || !result.data) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async login(data: LoginDto, res: Response, remaining: any) {
    try {
      const modifyData = {
        ...data,
        userAgent: remaining['user-agent'] ?? null,
        platform:
          remaining['sec-ch-ua-platform']?.toString().replace(/"/g, '') ?? null,
        language: remaining['accept-language'] ?? null,
      };

      const result = await firstValueFrom(
        this.authClient.send('auth.login', modifyData),
      );

      this.logger.log('REsult=', JSON.stringify(result));

      if (
        !result ||
        result.success !== true ||
        !result.data ||
        typeof result.data.refreshToken !== 'string' ||
        !result.data.refreshToken
      ) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      if (data.remember) {
        this.setRefreshCookie(res, result.data.refreshToken);
      }

      const { refreshToken, ...responseData } = result.data;
      return {
        success: result.success,
        data: responseData,
      };
    } catch (error) {
      this.logger.error('REsult=', JSON.stringify(error));
      handleRpcError(error, this.logger);
    }
  }

  async google(data: GoogleDto, res: Response, remaining: any) {
    try {
      const modifyData = {
        ...data,
        userAgent: remaining['user-agent'] ?? null,
        platform:
          remaining['sec-ch-ua-platform']?.toString().replace(/"/g, '') ?? null,
        language: remaining['accept-language'] ?? null,
      };

      const result = await firstValueFrom(
        this.authClient.send('auth.google', modifyData),
      );

      this.logger.log('REsult=', JSON.stringify(result));

      if (!result || result.success !== true || !result.data) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      this.setRefreshCookie(res, result.data.refreshToken);

      const { refreshToken, ...responseData } = result.data;
      return {
        success: result.success,
        data: responseData,
      };
    } catch (error) {
      this.logger.error('REsult=', JSON.stringify(error));
      handleRpcError(error, this.logger);
    }
  }

  async logout(user: JwtPayload, dto: LogoutDto, res: Response) {
    try {
      this.logger.log(
        `Signed out ${user.email}${dto.allDevices ? ' on all devices' : ''}`,
      );

      const modifyData = { ...dto, user };

      const response = await firstValueFrom(
        this.authClient.send('auth.logout', modifyData),
      );

      const result =
        typeof response === 'string' ? JSON.parse(response) : response;

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');

        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());

      return {
        success: true,
        message: result.message,
      };
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async verifyOtp(
    { otpType, email, otp }: VerifyOtpDto,
    res: Response,
    headerData?: any,
  ) {
    try {
      this.logger.log(`Verify Otp For ${email}`);

      const modifyData = {
        otpType,
        email,
        otp,
        userAgent: headerData['user-agent'] ?? null,
        platform:
          headerData['sec-ch-ua-platform']?.toString().replace(/"/g, '') ??
          null,
        language: headerData['accept-language'] ?? null,
      };

      const result = await firstValueFrom(
        this.authClient.send('auth.verify-otp', modifyData),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true || !result?.data) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      if (result.data?.refreshToken) {
        this.logger.log('Refresh Token ', result.data?.refreshToken);
        this.setRefreshCookie(res, result.data?.refreshToken);
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async resendOtp(dto: ResendOtpDto) {
    try {
      this.logger.log(`Resend Otp ${dto.email}`);

      const result = await firstValueFrom(
        this.authClient.send('auth.resend-otp', dto),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    try {
      this.logger.log(`Verify Otp For ${dto.email}`);

      const result = await firstValueFrom(
        this.authClient.send('auth.forgot-password', dto),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async verifyPasswordResetOtp(dto: VerifyResetOtpDto) {
    try {
      this.logger.log(`Forgot password reset password otp ${dto.email}`);

      const result = await firstValueFrom(
        this.authClient.send('auth.verify-reset-otp', dto),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async resetPassword(dto: ResetPasswordDto) {
    try {
      this.logger.log(`Reset Password ${dto.email}`);

      const result = await firstValueFrom(
        this.authClient.send('auth.reset-password', dto),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async refresh(
    refreshToken: string | undefined,
    res: Response,
    userAgent?: string,
  ) {
    try {
      if (!refreshToken) {
        throw new UnauthorizedException('Unauthorization user');
      }
      this.logger.log(`Refresh Token  ${refreshToken}`);

      const modifyData = { refreshToken, userAgent };

      const result = await firstValueFrom(
        this.authClient.send('auth.refresh', modifyData),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      this.logger.warn('refreshToken', result?.data?.refreshToken);
      this.setRefreshCookie(res, result.data.refreshToken);

      return result;
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
      handleRpcError(error, this.logger);
    }
  }

  // async checkEmailMobile(dto: LogoutDto) {
  //   try {
  //     this.logger.log('Verify Email Mobile');

  //     const modifyData = { ...dto, user };

  //     const result = await firstValueFrom(
  //       this.authClient.send('auth.logout', modifyData),
  //     );

  //     this.logger.log('result:', result);

  //     if (!result || result.success !== true) {
  //       this.logger.error('Invalid response received from Auth service');
  //       throw new InternalServerErrorException(
  //         'Invalid response from authentication service',
  //       );
  //     }

  //     res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());

  //     return {
  //       success: true,
  //       message: result.message,
  //     };
  //   } catch (error) {
  //     handleRpcError(error, this.logger);
  //   }
  // }
}
