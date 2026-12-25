import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Cache } from 'cache-manager';
import * as bcrypt from 'bcryptjs';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import {
  Prisma,
  SESSION_STATUS,
  User,
  UserStatus,
} from '../../../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { generateUniqueValue } from './crypto.util';
import { S3Service } from './config/s3Config';
import { PresignedUrlDto } from './dto/presignedUrl.dto';
import { ChangeEmailDto } from '../users/dto/chagne-email.dto';
import { ChangeMobileDto } from '../users/dto/change-mobile.dto';
import { SendOtpDto } from '../users/dto/send-otp.dto';
import { RedisService } from '../redis/redis.service';
import { OTP_TYPE, TokenPurpose } from '../common/enum';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { TempJwtPayload } from '../common/constants.type';
import { REDIS_KEYS } from '../common/constants';
import { UAParser } from 'ua-parser-js';

export interface CachedSession {
  sessionId: string;
  userId: string;
  tokenHash: string;
  language: string | null;
  platform: string | null | undefined;
  userAgent: string | null | undefined;
  createdAt: string;
}
type ChangeEmailStatus = {
  userId: string;
  otp: string;
} & (
  | {
      newEmail: string;
      countryCode?: string;
      mobileNumber?: string;
    }
  | {
      newEmail?: string;
      countryCode: string;
      mobileNumber: string;
    }
);

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_LENGTH = 4;
const BCRYPT_ROUNDS = 12;
const MAX_OTP_ATTEMPTS = 5;
const OTP_ATTEMPTS_TTL_MS = 15 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 5 * 60 * 1000;
const TWO_FACTOR_CHALLENGE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class SharedService {
  private readonly logger = new Logger(SharedService.name);
  private readonly sessionTTL = 7 * 24 * 60 * 60 * 1000;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheService: Cache,
    public readonly prisma: PrismaService,
    private readonly s3Service: S3Service,
    public readonly redisService: RedisService,
    private readonly jwtService: JwtService,
  ) {}
  //(alias) type UserStatus = "ACTIVE" | "INACTIVE" | "BLOCKED" | "DELETED"

  async cleanObjectEntries(item) {
    return Object.fromEntries(
      Object.entries(item).filter(
        ([key, value]) => value !== undefined && value !== null && value !== '',
      ),
    );
  }

  async handleInvalidStatus(status: UserStatus) {
    if (status === UserStatus.BLOCKED) {
      throw new ForbiddenException(
        'Your account has been blocked. Please contact developer',
      );
    } else if (status === UserStatus.DELETED) {
      throw new UnauthorizedException('Invalid email or password.');
    } else if (status === UserStatus.INACTIVE) {
      throw new ForbiddenException(
        'Your account is inactive. Please contact support.',
      );
    } else {
      return;
    }
  }

  async signTempToken(admin: User, purpose: TokenPurpose): Promise<string> {
    const payload: TempJwtPayload = {
      sub: admin.id,
      role: admin.role,
      purpose,
    };
    // Signed with the default (access) secret so AuthGaurd can verify it; the
    // `purpose` claim keeps it from being accepted as an access token.
    return this.jwtService.signAsync(payload, {
      expiresIn: (process.env.TEMP_TOKEN_TTL ??
        '5m') as JwtSignOptions['expiresIn'],
    });
  }

  async handleFailedLoginAttempts(userId: string) {
    const key = `login:attemps:${userId}`;
    const redis = await this.redisService.getClient();

    const attempts = await redis.incr(key);

    if (attempts === 1) {
      await redis.expire(key, 120);
    }

    if (attempts >= 5) {
      const ttl = await redis.ttl(key);
      throw new HttpException(
        `Too many failed login attempts. Please try again after ${ttl} seconds.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    throw new UnauthorizedException(
      'Invalid email or password. Please try again.',
    );
  }
  async checkFailedLoginLimits(userId: string) {
    const key = `login:attemps:${userId}`;
    const redis = await this.redisService.getClient();

    const attempts = await redis.get(key);

    if (attempts && Number(attempts) >= 5) {
      const ttl = await redis.ttl(key);
      throw new HttpException(
        `Too many failed login attempts. Please try again after ${ttl} seconds.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async getUploadUrl(dto: PresignedUrlDto, userId: string) {
    return this.s3Service.getUploadUrl(dto, userId);
  }

  async isValidUrl(key: string) {
    // HeadObject takes the object key, not the public URL.
    return this.s3Service.isValidFile(key);
  }

  deleteFileFromS3(key: string) {
    return this.s3Service.deleteFile(key);
  }

  serializeBigInt<T>(data: T): T {
    return JSON.parse(
      JSON.stringify(data, (_, value) =>
        typeof value === 'bigint' ? value.toString() : value,
      ),
    );
  }

  getS3Url(key?: string | null) {
    if (!key) return '';
    if (key.startsWith('http')) return key;
    const base = process.env.S3_BASE_URL;
    return `${base}${key}`;
  }

  parseUserAgent(userAgent?: string | null) {
    const parser = new UAParser(userAgent ?? '');
    const { browser, os, device, cpu } = parser.getResult();
    return {
      browser: browser.name ?? null,
      browserVersion: browser.version ?? null,
      os: os.name ?? null,
      osVersion: os.version ?? null,
      deviceType: device.type ?? null,
      deviceVendor: device.vendor ?? null,
      deviceModel: device.model ?? null,
      architecture: cpu.architecture ?? null,
    };
  }
  getLanguage(language?: string | null): string | null {
    if (!language) return null;

    const code = language.split(',')[0].split(';')[0].trim();

    try {
      return (
        new Intl.DisplayNames(['en'], {
          type: 'language',
        }).of(code) ?? code
      );
    } catch {
      return code;
    }
  }

  async cacheSession({
    sessionId,
    userId,
    token,
    userAgent,
    platform,
    language,
  }: {
    sessionId: string;
    userId: string;
    token: string;
    userAgent: string | null | undefined;
    platform: string | null | undefined;
    language: string | null | undefined;
  }) {
    // Only hashes are kept, so a Redis dump cannot be replayed as tokens.
    const session: CachedSession = {
      sessionId,
      userId,
      tokenHash: this.hashToken(token),
      userAgent: userAgent,
      platform: platform,
      language: language?.split(',')[0]?.split(';')[0] || 'en',
      createdAt: new Date().toISOString(),
    };

    const key = REDIS_KEYS.AUTH_SESSION + userId;
    const redis = this.redisService.getClient();
    await redis.hset(key, sessionId, JSON.stringify(session));
    const getAccurateSession = this.parseUserAgent(userAgent);
    const activeSession = {
      sessionId: sessionId,
      userId: userId,
      userAgent: userAgent,
      platform: getAccurateSession.browser, // browser
      platformVersion: getAccurateSession.browserVersion,
      os: getAccurateSession.os,
      osVersion: getAccurateSession.osVersion,
      deviceType: getAccurateSession.deviceType,
      deviceModel: getAccurateSession.deviceModel,
      language: this.getLanguage(language),
      status: SESSION_STATUS.ACTIVE,
      createdAt: new Date(),
    };
    await redis.call('HEXPIRE', key, 15 * 24 * 60 * 60, 'FIELDS', 1, sessionId);
    void Promise.all([
      this.prisma.userSessions.create({ data: activeSession }),
    ]).catch((error) => {
      this.logger.error('Failed to process session', error);
    });
  }

  async getSession(
    sessionId: string,
    userId: string,
  ): Promise<CachedSession | null> {
    const redis = this.redisService.getClient();
    const key = REDIS_KEYS.AUTH_SESSION + userId;
    const session = await redis.hget(key, sessionId);
    return session ? (JSON.parse(session) as CachedSession) : null;
  }

  async getUserSessionIds(userId: string): Promise<string[]> {
    return (
      (await this.cacheService.get<string[]>(this.userSessionsKey(userId))) ??
      []
    );
  }

  async deleteSession(sessionId: string, userId: string) {
    const key = REDIS_KEYS.AUTH_SESSION + userId;
    const redis = this.redisService.getClient();
    await redis.hdel(key, sessionId);
    await this.prisma.userSessions.update({
      where: { sessionId: sessionId },
      data: { inactiveAt: new Date(), status: SESSION_STATUS.INACTIVE },
    });
  }

  async changeMobileRedis(dto: ChangeMobileDto & { userId: string }) {
    try {
      const resultOtp = await this.generateOtpNew();
      const data = {
        mobileNumber: dto.mobileNumber,
        countryCode: dto.countryCode,
        userId: dto.userId,
        otp: resultOtp.otpHash,
      };

      const key = `users:mobile-change:${dto.userId}`;
      await this.cacheService.set<ChangeEmailStatus>(key, data, 600000);
      this.logger.log('OTP result:', resultOtp);
      return resultOtp.otp;
    } catch (error) {
      this.logger.error('Redis mobile changes ', error);
    }
  }

  async changeEmailRedis(dto: ChangeEmailDto) {
    try {
      const resultOtp = await this.generateOtpNew();
      const data = {
        newEmail: dto.newEmail,
        userId: dto.userId,
        otp: resultOtp.otpHash,
      };

      const key = `users:email-change:${dto.userId}`;
      await this.cacheService.set<ChangeEmailStatus>(key, data, 600000);
      this.logger.log('OTP result:', resultOtp);
      return resultOtp.otp;
    } catch (error) {
      this.logger.error('Redis changeEmail', error);
    }
  }

  async checkEmailChangeStatus(
    userId: string,
    changesType: 'MOBILE' | 'EMAIL',
  ) {
    try {
      const key =
        changesType === 'EMAIL'
          ? `users:email-change:${userId}`
          : `users:mobile-change:${userId}`;

      const [fetchRecord, remainingTTL] = await Promise.all([
        this.cacheService.get<ChangeEmailStatus>(key),
        this.cacheService.ttl(key),
      ]);
      return { fetchRecord, remainingTTL };
    } catch (error) {
      this.logger.error('Redis changeEmail', error);
    }
  }

  async verifyOtp(otpType: string, otp: string, userId: string) {
    try {
      let key: string;
      if (otpType === 'MOBILE') {
        key = `users:mobile-change:${userId}`;
      } else {
        key = `users:email-change:${userId}`;
      }
      const value = await this.cacheService.get<ChangeEmailStatus>(key);

      if (value && value?.otp) {
        const isValidOtp = this.otpMatches(otp, value.otp);
        if (isValidOtp) {
          await this.cacheService.del(key);
        }
        return { success: true, data: { isvalidOtp: isValidOtp } };
      } else {
        return { success: false };
      }
    } catch (error) {
      this.logger.error('Redis verifyOtp', error);
    }
  }

  async sendOtp(data: SendOtpDto) {
    try {
      let key: string;
      if (data.otpType === 'MOBILE') {
        key = `users:mobile-verification:${data.userId}`;
      } else {
        key = `users:email-verification:${data.userId}`;
      }

      const otpResult = await this.generateOtpNew();
      this.logger.warn('otpResult=>', otpResult);
      const redisData = {
        userId: data.userId,
        otpHash: otpResult.otpHash,
      };
      const value = await this.cacheService.set<{
        userId: string;
        otpHash: string;
      }>(key, redisData, 600000);

      return otpResult.otp;
    } catch (error) {
      this.logger.error('Redis verifyOtp', error);
    }
  }

  async verifyOtpResult(data: SendOtpDto & { otp: string }) {
    try {
      let key: string;
      if (data.otpType === 'MOBILE') {
        key = `users:mobile-verification:${data.userId}`;
      } else {
        key = `users:email-verification:${data.userId}`;
      }

      const value = await this.cacheService.get<{
        userId: string;
        otpHash: string;
      }>(key);

      if (!value || !value?.otpHash) {
        return { success: false };
      }
      const isValidOtp = await this.otpMatches(data.otp, value.otpHash);
      if (isValidOtp) {
        return { success: true, data: { isValid: true } };
      }
      return { success: true, data: { isValid: false } };
    } catch (error) {
      this.logger.error('Redis verifyOtp', error);
    }
  }

  async deleteAllUserSessions(userId: string): Promise<void> {
    const redis = this.redisService.getClient();
    const key = REDIS_KEYS.AUTH_SESSION + userId;

    await redis.del(key);

    await this.prisma.userSessions.updateMany({
      where: {
        userId,
        status: SESSION_STATUS.ACTIVE,
      },
      data: {
        status: SESSION_STATUS.INACTIVE,
        inactiveAt: new Date(),
      },
    });
  }

  private sessionKey(sessionId: string): string {
    return `session:${sessionId}`;
  }

  private userSessionsKey(userId: string): string {
    return `user-sessions:${userId}`;
  }

  // ---- Two-factor sign-in ---------------------------------------------------

  /**
   * Starts a pending two-factor sign-in: returns a one-off token the client
   * sends back with the authenticator code. Only its hash is stored, mapped to
   * the user, and it expires after TWO_FACTOR_CHALLENGE_TTL_MS.
   */
  async createTwoFactorChallenge(userId: string): Promise<string> {
    const token = generateUniqueValue(32);

    await this.cacheService.set(
      this.twoFactorKey(token),
      userId,
      TWO_FACTOR_CHALLENGE_TTL_MS,
    );

    return token;
  }

  /**
   * The user a pending two-factor sign-in belongs to, or null when the token
   * is unknown or expired. The token is deleted, so it works once.
   */
  async consumeTwoFactorChallenge(token: string): Promise<string | null> {
    const key = this.twoFactorKey(token);
    const userId = (await this.cacheService.get<string>(key)) ?? null;

    await this.cacheService.del(key);

    return userId;
  }

  private twoFactorKey(token: string): string {
    return `2fa-challenge:${this.hashToken(token)}`;
  }

  async generateOtp(otpType: OTP_TYPE, identifier: string): Promise<string> {
    const max = 10 ** OTP_LENGTH;
    const otp = String(randomInt(0, max)).padStart(OTP_LENGTH, '0');
    await this.storeOtpHash(otpType, identifier, this.hashOtp(otp));
    return otp;
  }

  async generateOtpNew() {
    const max = 10 ** 6;
    const otp = String(randomInt(0, max)).padStart(OTP_LENGTH, '0');
    return { otp, otpHash: this.hashOtp(otp) };
  }

  hashOtp(otp: string): string {
    return createHash('sha256').update(otp).digest('hex');
  }

  async storeOtpHash(otpType: OTP_TYPE, identifier: string, otpHash: string) {
    await this.cacheService.set(
      this.otpKey(otpType, identifier),
      otpHash,
      OTP_TTL_MS,
    );
    await this.cacheService.set(
      this.otpResendCooldownKey(otpType, identifier),
      Date.now() + OTP_RESEND_COOLDOWN_MS,
      OTP_RESEND_COOLDOWN_MS,
    );
  }

  async otpResendCooldownRemaining(
    otpType: OTP_TYPE,
    identifier: string,
  ): Promise<number> {
    const readyAt = await this.cacheService.get<number>(
      this.otpResendCooldownKey(otpType, identifier),
    );

    if (!readyAt) {
      return 0;
    }

    return Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
  }

  async getOtpHash(
    otpType: OTP_TYPE,
    identifier: string,
  ): Promise<string | undefined> {
    return (
      (await this.cacheService.get<string>(this.otpKey(otpType, identifier))) ??
      undefined
    );
  }

  async deleteOtp(otpType: OTP_TYPE, identifier: string) {
    await Promise.all([
      this.cacheService.del(this.otpKey(otpType, identifier)),
      this.cacheService.del(this.otpAttemptsKey(otpType, identifier)),
      this.cacheService.del(this.otpResendCooldownKey(otpType, identifier)),
    ]);
  }

  // Returns the running total of failed attempts against the current code.
  async recordFailedOtpAttempt(
    otpType: OTP_TYPE,
    identifier: string,
  ): Promise<number> {
    const key = this.otpAttemptsKey(otpType, identifier);
    const attempts = ((await this.cacheService.get<number>(key)) ?? 0) + 1;
    // Outlives the code on purpose: a budget that died with each code would
    // reset every time a new one was requested.
    await this.cacheService.set(key, attempts, OTP_ATTEMPTS_TTL_MS);
    return attempts;
  }

  // OTP_TYPE members are strings, so interpolating the value directly already
  // gives a readable key: `otp:EMAIL_VERIFICATION:<email>`.
  private otpKey(otpType: OTP_TYPE, identifier: string): string {
    return `otp:${otpType}:${identifier}`;
  }

  private otpAttemptsKey(otpType: OTP_TYPE, identifier: string): string {
    return `otp-attempts:${otpType}:${identifier}`;
  }

  private otpResendCooldownKey(otpType: OTP_TYPE, identifier: string): string {
    return `otp-cooldown:${otpType}:${identifier}`;
  }

  // ---- Passwords ----------------------------------------------------------

  hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, BCRYPT_ROUNDS);
  }

  comparePassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  // ---- Account state ------------------------------------------------------

  /**
   * Refuses accounts that exist but must not be used. Shared because every
   * entry point — register, login, resend, verify, password reset — owes the
   * caller the same answer for a suspended or closed account.
   */
  assertAccountIsUsable(status: UserStatus): void {
    if (status === UserStatus.BLOCKED) {
      // 403 rather than 409: the details are not the problem, the account is.
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message:
          'This account has been suspended. Contact our support team if you believe this is a mistake.',
        action: 'CONTACT_SUPPORT',
      });
    }

    if (status === UserStatus.DELETED) {
      // 410 Gone: the account existed and was intentionally retired.
      throw new GoneException({
        code: 'ACCOUNT_CLOSED',
        message:
          'This account was closed. Reset your password to reopen it, or contact our support team.',
        action: 'RESTORE_ACCOUNT',
      });
    }
  }

  // ---- OTP verification ---------------------------------------------------

  /**
   * Throws unless `otp` matches the stored code. Lives here with the storage
   * it reads, so the attempt budget cannot be enforced in one caller and
   * forgotten in another.
   */
  async assertOtpIsValid(
    otpType: OTP_TYPE,
    identifier: string,
    otp: string,
  ): Promise<void> {
    const storedHash = await this.getOtpHash(otpType, identifier);

    // Absent means expired or never issued. Both are 410: the thing the client
    // is referring to is gone, and the fix is to ask for a new one.
    if (!storedHash) {
      throw new GoneException({
        code: 'OTP_EXPIRED',
        message: 'This code has expired. Request a new one to continue.',
        action: 'RESEND_OTP',
      });
    }

    if (this.otpMatches(otp, storedHash)) {
      return;
    }

    const attempts = await this.recordFailedOtpAttempt(otpType, identifier);
    const attemptsRemaining = MAX_OTP_ATTEMPTS - attempts;

    if (attemptsRemaining <= 0) {
      await this.deleteOtp(otpType, identifier);
      this.logger.warn(`OTP attempt limit reached for ${identifier}`);

      throw new HttpException(
        {
          code: 'OTP_ATTEMPTS_EXCEEDED',
          message:
            'Too many incorrect attempts. This code has been cancelled — request a new one.',
          action: 'RESEND_OTP',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    throw new UnauthorizedException({
      code: 'OTP_INVALID',
      message: 'That code is not correct. Check it and try again.',
      action: 'RETRY',
      attemptsRemaining,
    });
  }

  /** True when `refreshToken` is the one this session was last issued. */
  // refreshTokenMatches(session: CachedSession, refreshToken: string): boolean {
  //   const candidate = Buffer.from(this.hashToken(refreshToken), 'hex');
  //   // const expected = Buffer.from(session.refreshTokenHash!, 'hex');

  //   return (
  //     candidate.length === expected.length &&
  //     timingSafeEqual(candidate, expected)
  //   );
  // }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private otpMatches(otp: string, storedHash: string): boolean {
    const candidate = Buffer.from(this.hashOtp(otp), 'hex');
    const expected = Buffer.from(storedHash, 'hex');

    return (
      candidate.length === expected.length &&
      timingSafeEqual(candidate, expected)
    );
  }

  // ---- Database errors ----------------------------------------------------

  /**
   * Turns a unique-constraint violation into a 409 the client can act on.
   * Shared so a duplicate email reads the same whether it came from
   * registration or from an admin creating a user.
   */
  translateKnownErrors(error: unknown): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const columns = (error.meta?.target as string[] | undefined) ?? [];
      const field = columns.includes('phone') ? 'phone' : 'email';
      const label = field === 'phone' ? 'phone number' : 'email address';

      return new ConflictException({
        code: 'ACCOUNT_ALREADY_EXISTS',
        message: `An account with this ${label} already exists. Sign in instead, or reset your password if you have forgotten it.`,
        action: 'SIGN_IN',
        field,
      });
    }

    this.logger.error(error instanceof Error ? error.stack : String(error));
    return error;
  }
}
