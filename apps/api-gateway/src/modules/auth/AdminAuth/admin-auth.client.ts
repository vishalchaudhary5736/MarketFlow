import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import type { Response } from 'express';
import { AdminLogin } from './dto/login.dto';
import { firstValueFrom } from 'rxjs';
import { handleRpcError } from '../../../common/utils/rpc-error.utils';
import { JwtPayload } from '../../../common/utils/types';
import { LogoutDto } from './dto/logout.dto';
import { ChangePassword } from './dto/change-password.dto';
const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/admin/auth',
});

@Injectable()
export class AdminAuthService implements OnModuleInit, OnModuleDestroy {
  private readonly apiSubscribtion = [
    'admin.auth.login',
    'admin.auth.logout',
    'admin.auth.register',
    'admin.auth.changePassword',
    'admin.auth.me',
  ];
  private readonly logger = new Logger(AdminAuthService.name);

  constructor(
    @Inject('AUTH_SERVICE') private readonly authClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.apiSubscribtion.forEach((pattern) => {
      this.authClient.subscribeToResponseOf(pattern);
    });
    await this.authClient.connect();
  }

  async onModuleDestroy() {
    await this.authClient.close();
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...refreshCookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }

  async register(dto: AdminLogin) {
    try {
      this.logger.log('Register Dto', dto);

      const modifyData = { ...dto };

      const result = await firstValueFrom(
        this.authClient.send('admin.auth.register', modifyData),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true || !result?.data) {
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

  async login(dto: AdminLogin, res: Response) {
    try {
      this.logger.log('Login Dto', dto);

      const modifyData = { ...dto };

      const result = await firstValueFrom(
        this.authClient.send('admin.auth.login', modifyData),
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

  async me(userId: string) {
    try {
      this.logger.log('Login Dto', userId);

      const modifyData = { userId };

      const result = await firstValueFrom(
        this.authClient.send('admin.auth.me', modifyData),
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

  async logout(user: JwtPayload, dto: LogoutDto, res: Response) {
    try {
      this.logger.log(
        `Signed out ${user.email}${dto.allDevices ? ' on all devices' : ''}`,
      );

      const modifyData = { ...dto, user };

      const result = await firstValueFrom(
        this.authClient.send('admin.auth.logout', modifyData),
      );

      this.logger.log('result:', result);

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

  async changePassword(userId: string, dto: ChangePassword) {
    try {
      this.logger.log('change password ', dto);
      const modifyData = { ...dto, userId };
      this.logger.log('change password ', modifyData);

      const result = await firstValueFrom(
        this.authClient.send('admin.auth.changePassword', modifyData),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return {
        success: true,
        message: result.message,
      };
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }
}
