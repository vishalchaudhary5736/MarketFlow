import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { handleRpcError } from '../../../common/utils/rpc-error.utils';
import { firstValueFrom } from 'rxjs';
import type { Response } from 'express';
import { TwoFaCodeDto } from './dto/two-fa-code.dto';
import { DisableTwoFa } from './dto/disable-2fa.dto';
const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/admin/auth',
});

@Injectable()
export class TwoFaService implements OnModuleInit, OnModuleDestroy {
  private readonly apiSubscribtion = [
    'admin.auth.twoFaSetup',
    'admin.auth.logout',
    'admin.auth.verify2Fa',
    'admin.auth.register',
    'admin.auth.disableTwoFa',
    'admin.auth.twoFaConfirm',
    'admin.twofa.generateRecoverycode',
  ];
  private readonly logger = new Logger(TwoFaService.name);

  constructor(
    @Inject('AUTH_SERVICE') private readonly twoFaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.apiSubscribtion.forEach((pattern) => {
      this.twoFaClient.subscribeToResponseOf(pattern);
    });
    await this.twoFaClient.connect();
  }

  async onModuleDestroy() {
    await this.twoFaClient.close();
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...refreshCookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }

  async setup(userId: string, res: Response) {
    try {
      this.logger.log('Inside the 2fa setup');

      const result = await firstValueFrom(
        this.twoFaClient.send('admin.auth.twoFaSetup', { userId: userId }),
        { defaultValue: null },
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true || !result?.data) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      //   if (result.data?.refreshToken) {
      //     this.logger.log('Refresh Token ', result.data?.refreshToken);
      //     this.setRefreshCookie(res, result.data?.refreshToken);
      //   }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async setupConfirm(userId: string, dto: TwoFaCodeDto, userAgent?: string) {
    try {
      this.logger.log('Inside the 2fa setup confirm');

      const modifyData = { userId, ...dto, userAgent };

      const result = await firstValueFrom(
        this.twoFaClient.send('admin.auth.twoFaConfirm', modifyData),
        { defaultValue: null },
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true || !result?.data) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      //   if (result.data?.refreshToken) {
      //     this.logger.log('Refresh Token ', result.data?.refreshToken);
      //     this.setRefreshCookie(res, result.data?.refreshToken);
      //   }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async disable2fa(userId: string, dto: DisableTwoFa) {
    try {
      this.logger.log('Disable Two FA', dto);

      const modifyData = { userId, ...dto };

      const result = await firstValueFrom(
        this.twoFaClient.send('admin.auth.disableTwoFa', modifyData),
        { defaultValue: null },
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      //   if (result.data?.refreshToken) {
      //     this.logger.log('Refresh Token ', result.data?.refreshToken);
      //     this.setRefreshCookie(res, result.data?.refreshToken);
      //   }

      return result;
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }
  async verify2fa(userId: string, dto: TwoFaCodeDto, res: Response) {
    try {
      this.logger.log('Verify Two FA', dto);

      const modifyData = { userId, ...dto };

      const result = await firstValueFrom(
        this.twoFaClient.send('admin.auth.verify2Fa', modifyData),
        { defaultValue: null },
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

  async generateRecoverycode(userId: string, dto: { password: string }) {
    try {
      this.logger.log('Verify Two FA', userId);

      const modifyData = { userId, ...dto };

      const result = await firstValueFrom(
        this.twoFaClient.send('admin.twofa.generateRecoverycode', modifyData),
        { defaultValue: null },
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
}
