import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { SharedService } from '../shared/shared.service';
import { UserRole, UserStatus } from '../../../../generated/prisma/enums';
import { generateSecret, generateURI, verify } from 'otplib';
import { NAVIGATION_SCREENS } from '../common/constants';
import * as bcrypt from 'bcryptjs';
import {
  AuthTokens,
  JwtPayload,
  RefreshTokenPayload,
} from '../shared/shared.types';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
const RECOVERY_CODE_COUNT = 10;
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCode,
} from '../shared/crypto.util';
import { toDataURL } from 'qrcode';
import { TokenPurpose } from '../common/enum';

@Injectable()
export class TwoFaService {
  private readonly logger = new Logger(TwoFaService.name);
  private readonly accessSecret = process.env.JWT_ACCESS_SECRET;
  private readonly refreshSecret = process.env.JWT_REFRESH_SECRET;
  private readonly issuer = 'Marketplace';
  constructor(
    private readonly sharedService: SharedService,
    private readonly jwtService: JwtService,
  ) {}

  private checkRedisTTL(ttl: number) {
    const minutes = Math.floor(ttl / 60);
    const second = ttl % 60;

    const remainingTime = [
      minutes > 0 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : '',
      second > 0 ? `${second} second${second === 1 ? '' : 's'}` : '',
    ]
      .filter(Boolean)
      .join(' and ');
    throw new HttpException(
      `You have recently generated recovery codes. Please wait ${remainingTime} before generating new ones.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private generateTwoFactorSecret(email: string): {
    secret: string;
    otpauthUrl: string;
  } {
    const secret = generateSecret({ length: 20 });
    const otpauthUrl = generateURI({
      issuer: this.issuer,
      label: email,
      secret,
    });

    return { secret, otpauthUrl };
  }

  private async generaterecoveryCode(id: string) {
    this.logger.log('generaterecoveryCode', id);

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      generateRecoveryCode(),
    );

    const hashRecoveryCode = await Promise.all(
      recoveryCodes.map(async (recoveryCode) => ({
        userId: id,
        codeHash: await bcrypt.hash(recoveryCode, 12),
      })),
    );

    return { recoveryCodes, hashRecoveryCode };
  }

  private generateTwoFactorOtpAuthUrl(secret: string, email: string): string {
    const otpauthUrl = generateURI({
      issuer: this.issuer,
      label: email,
      secret,
    });

    return otpauthUrl;
  }

  private async generateQrCodeDataUrl(otpauthUrl: string) {
    return toDataURL(otpauthUrl);
  }

  async verifyCode(secret: string, token: string) {
    const result = await verify({
      secret,
      token: token.trim(),
    });
    return result.valid;
  }

  private assertValidCode(secret: string, code: string): void {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
      throw new BadRequestException(
        'Authentication code must contain 6 digits',
      );
    }

    const valid = this.verifyCode(secret, code);

    if (!valid) {
      throw new BadRequestException(
        'Invalid authentication code. Please try again.',
      );
    }
  }

  private async issueTokens(
    user: { email: string; id: string; role: UserRole },
    sessionId: string,
    purpose?: string,
  ) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      purpose: purpose ?? TokenPurpose.ACCESS,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: '1h',
      }),
      this.jwtService.signAsync(
        {
          sub: user.id,
          sessionId,
          jti: randomBytes(16).toString('base64url'),
        } satisfies RefreshTokenPayload,
        {
          secret: this.refreshSecret,
          expiresIn: '7d',
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  private async startSession(
    user: { id: string; email: string; role: UserRole },
    userAgent: string | null,
    platform: string | null,
    language: string | null,
    purpose: string | TokenPurpose,
  ): Promise<AuthTokens> {
    const sessionId = randomBytes(16).toString('base64url');
    const tokens = await this.issueTokens(user, sessionId, purpose);

    await this.sharedService.cacheSession({
      sessionId,
      userId: user.id,
      token: tokens.accessToken,
      userAgent: userAgent ?? null,
      platform: platform,
      language: language,
    });

    return tokens;
  }

  async twoFaSetup(dto: { userId: string }) {
    const admin = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      select: {
        id: true,
        email: true,
        status: true,
        twoFactorEnabled: true,
      },
    });

    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    if (admin.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Admin account is not active');
    }

    if (admin.twoFactorEnabled) {
      throw new ConflictException(
        'Two-factor authentication is already enabled',
      );
    }

    const key = `admin:2fa:setup:${admin.id}`;
    const redis = this.sharedService.redisService.getClient();
    let secret = await redis.get(key);
    let otpauthUrl: null | string = null;

    if (!secret) {
      const generatedSecret = this.generateTwoFactorSecret(admin.email);
      await redis.set(key, generatedSecret.secret, 'EX', 300, 'NX');
      secret = generatedSecret.secret;
      otpauthUrl = generatedSecret.otpauthUrl;
    }

    if (!secret) {
      throw new InternalServerErrorException(
        'Unable to initialize two-factor authentication',
      );
    }
    if (!otpauthUrl) {
      otpauthUrl = this.generateTwoFactorOtpAuthUrl(secret, admin.email);
    }
    this.logger.log('Secret:', secret);
    this.logger.log('otpauthUrl:', otpauthUrl);

    const qrCode = await this.generateQrCodeDataUrl(otpauthUrl);

    const expiresIn = await redis.ttl(key);
    if (expiresIn <= 0) {
      throw new GoneException('2FA setup expired. Please try again');
    }

    return {
      success: true,
      message: 'Two-factor authentication setup initiated',
      data: {
        qrCode: qrCode,
        otpauthUrl: otpauthUrl,
        manualEntryKey: secret,
        expiresIn: expiresIn,
      },
    };
  }

  async twoFaSetupConfirm(dto: {
    userId: string;
    code: string;
    userAgent: string | null;
    platform: string | null;
    language: string | null;
  }) {
    const admin = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        twoFactorEnabled: true,
      },
    });

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new NotFoundException('Admin not found');
    }

    if (admin.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Admin account is not active');
    }

    if (admin.twoFactorEnabled) {
      throw new ConflictException(
        'Two-factor authentication is already enabled',
      );
    }

    // STEP 1: Retrieve temporary secret from Redis
    const key = `admin:2fa:setup:${admin.id}`;
    const redis = this.sharedService.redisService.getClient();
    const secret = await redis.get(key);

    if (!secret) {
      throw new GoneException('2FA setup has expired. Please start again.');
    }

    // STEP 2: Verify authentication code
    this.assertValidCode(secret, dto.code);

    // STEP 3: Generate recovery codes
    const { recoveryCodes, hashRecoveryCode } = await this.generaterecoveryCode(
      admin.id,
    );

    const encryptedSecret = encryptSecret(secret);

    const adminData = await this.sharedService.prisma.$transaction(
      async (tx) => {
        const result = await tx.user.updateMany({
          where: {
            id: admin.id,
            role: UserRole.ADMIN,
            status: UserStatus.ACTIVE,
            twoFactorEnabled: false,
          },
          data: {
            twoFactorEnabled: true,
            twoFactorSetupCompleted: true,
            twoFactorSecret: encryptedSecret,
          },
        });

        if (result.count !== 1) {
          throw new ConflictException(
            'Account state changed. Please sign in again.',
          );
        }

        await tx.recoveryCode.deleteMany({
          where: { userId: admin.id },
        });

        await tx.recoveryCode.createMany({
          data: hashRecoveryCode,
        });

        return tx.user.findUniqueOrThrow({
          where: { id: admin.id },
          select: {
            id: true,
            email: true,
            role: true,
            firstName: true,
            lastName: true,
            status: true,
            twoFactorEnabled: true,
            twoFactorSetupCompleted: true,
          },
        });
      },
    );

    // STEP 7: Delete temporary secret from Redis
    await redis.del(key);

    // STEP 8: Create admin login session
    const token = await this.startSession(
      adminData,
      dto.userAgent,
      dto.platform,
      dto.language,
      TokenPurpose.ACCESS,
    );

    // STEP 9: Return tokens and recovery codes
    return this.sharedService.serializeBigInt({
      success: true,
      data: {
        message: 'Sign in successfully',
        userDetail: adminData,
        accessToken: token.accessToken,
        refreshToken: token.refreshToken,
        nextStep: NAVIGATION_SCREENS.RECOVERY_CODE,
        recoveryCodes: {
          message:
            'Save these recovery codes securely. Each code can only be used once.',
          codes: recoveryCodes,
        },
      },
    });
  }

  async disableTwoFa(dto: { userId: string; code: string; password: string }) {
    const adminDetail = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      select: {
        twoFactorEnabled: true,
        twoFactorSecret: true,
        twoFactorSetupCompleted: true,
        passwordHash: true,
      },
    });

    if (!adminDetail) {
      throw new UnauthorizedException('Admin not found.');
    }

    if (!adminDetail?.twoFactorEnabled) {
      throw new BadRequestException(
        'Two-factor authentication already disabled',
      );
    }

    if (!adminDetail?.twoFactorSecret) {
      throw new BadRequestException(
        'Two-factor authentication secret required.',
      );
    }

    const isValidPassword = await this.sharedService.comparePassword(
      dto.password,
      adminDetail.passwordHash!,
    );

    if (!isValidPassword) {
      throw new BadRequestException('Invalid password. Please try again.');
    }

    const secret = await decryptSecret(adminDetail.twoFactorSecret);
    const isValidCode = await this.verifyCode(secret, dto.code);

    if (!isValidCode) {
      throw new BadRequestException('Invalid authenticator code.');
    }

    await this.sharedService.prisma.user.update({
      where: { id: dto.userId },
      data: {
        twoFactorEnabled: false,
        twoFactorSetupCompleted: false,
        twoFactorSecret: null,
      },
    });

    return {
      success: true,
      message: 'Two-factor disabled successfully.',
    };
  }

  async verifyTwoFa(dto: {
    userId: string;
    code: string;
    userAgent: string | null;
    platform: string | null;
    language: string | null;
  }) {
    const adminDetail = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      omit: { passwordHash: true },
    });

    if (!adminDetail) {
      throw new UnauthorizedException('Admin not found.');
    }

    if (!adminDetail?.twoFactorEnabled) {
      throw new BadRequestException(
        'Two-factor authentication already disabled',
      );
    }

    if (!adminDetail?.twoFactorSecret) {
      throw new BadRequestException(
        'Two-factor authentication secret required.',
      );
    }

    const secret = await decryptSecret(adminDetail.twoFactorSecret);
    const isValidCode = await this.verifyCode(secret, dto.code);

    if (!isValidCode) {
      throw new BadRequestException('Invalid authenticator code.');
    }

    const token = await this.startSession(
      adminDetail,
      dto.userAgent,
      dto.platform,
      dto.language,
      TokenPurpose.ACCESS,
    );

    return this.sharedService.serializeBigInt({
      success: true,
      message: 'Login successfully',
      data: {
        message: 'Login successfully',
        userDetail: adminDetail,
        accessToken: token.accessToken,
        refreshToken: token.refreshToken,
        nextStep: NAVIGATION_SCREENS.DASHBOARD,
      },
    });
  }

  async me(dto: { userId: string }) {
    const adminDetail = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      omit: { passwordHash: true },
    });

    if (!adminDetail) {
      throw new UnauthorizedException('Admin not found.');
    }

    return this.sharedService.serializeBigInt({
      success: true,
      message: 'Login successfully',
      adminDetail,
    });
  }

  async generateRecoveryCodes(data: { userId: string; password: string }) {
    const key = `admin:recoverycode:generated:${data.userId}`;
    const redis = await this.sharedService.redisService.getClient();

    const ttl = await redis.ttl(key);
    if (ttl > 0) {
      await this.checkRedisTTL(ttl);
    }
    const { userId, password } = data;
    const { prisma } = this.sharedService;

    const admin = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        role: true,
        status: true,
        twoFactorEnabled: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== UserStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Invalid or inactive admin account.');
    }

    if (!admin.twoFactorEnabled) {
      throw new BadRequestException(
        'Two-factor authentication must be enabled first.',
      );
    }

    const isValidPassword = await this.sharedService.comparePassword(
      password,
      admin.passwordHash!,
    );

    if (!isValidPassword) {
      throw new BadRequestException('Incorrect password.');
    }

    const { recoveryCodes, hashRecoveryCode } =
      await this.generaterecoveryCode(userId);

    await prisma.$transaction([
      prisma.recoveryCode.deleteMany({
        where: { userId },
      }),
      prisma.recoveryCode.createMany({
        data: hashRecoveryCode,
      }),
    ]);

    const RECOVERY_CODE_COOLDOWN = 24 * 60 * 60;
    await redis.set(key, '1', 'EX', RECOVERY_CODE_COOLDOWN);

    return {
      success: true,
      message: 'Recovery codes generated successfully.',
      data: { recoveryCodes },
    };
  }

  async changePassword(dto: {
    userId: string;
    oldPassword: string;
    password: string;
  }) {
    this.logger.log('change password dto', dto);
    const key = `admin:change:password:${dto.userId}`;
    const redis = await this.sharedService.redisService.getClient();
    const ttl = await redis.ttl(key);
    if (ttl > 0) {
      await this.checkRedisTTL(ttl);
    }
    const { prisma } = this.sharedService;

    const admin = await prisma.user.findUnique({
      where: { id: dto.userId },
      select: {
        id: true,
        passwordHash: true,
        role: true,
        status: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== UserStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Invalid or inactive admin account.');
    }

    const isValidPassword = await this.sharedService.comparePassword(
      dto.oldPassword,
      admin.passwordHash!,
    );

    if (!isValidPassword) {
      throw new BadRequestException('Incorrect old password.');
    }

    const hashPassword = await this.sharedService.hashPassword(dto.password);

    await prisma.user.update({
      where: { id: dto.userId },
      data: { passwordHash: hashPassword },
    });

    const CHANGE_PASSWORD_COOLDOWN = 5 * 60;
    await redis.set(key, '1', 'EX', CHANGE_PASSWORD_COOLDOWN);
    return { success: true, message: 'Password changed successfully.' };
  }
}
