import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import {
  AccountType,
  User,
  UserRole,
  UserStatus,
} from '../../../../generated/prisma/client';

import { SharedService } from '../shared/shared.service';
import {
  AuthTokens,
  JwtPayload,
  PublicUser,
  RefreshTokenPayload,
} from '../shared/shared.types';
import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { LogoutDto } from './dto/logout.dto';
import { CheckEmailMobileDto } from './dto/checkEmailMobile.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { VerifyResetOtpDto } from './dto/verify-reset-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { LoginDto } from './dto/login.dto';
import { CustomerRegisterDto } from './dto/customer-register.dto';
import { ClientKafka } from '@nestjs/microservices';
import { OTP_TYPE, TokenPurpose } from '../common/enum';
import { ENVIRONMENT_VARIABLE, NAVIGATION_SCREENS } from '../common/constants';
import { GoogleDto } from './dto/google.dto';
import { GoogleAuthService } from '../shared/google-auth.service';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_DURATION_MS = 15 * 60 * 1000;
const RECOVERY_CODE_COUNT = 10;

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/auth',
});

@Injectable()
export class CustomerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CustomerService.name);
  private readonly accessSecret = ENVIRONMENT_VARIABLE.JWT_ACCESS_SECRET;
  private readonly refreshSecret = ENVIRONMENT_VARIABLE.JWT_REFRESH_SECRET;
  private readonly BY_PASS_EMAIL_VERIFICATION =
    (process.env.BY_PASS_EMAIL_VERIFICATION ?? 'true') === 'true';

  constructor(
    private readonly sharedService: SharedService,
    private readonly jwt: JwtService,
    private readonly googleService: GoogleAuthService,
    @Inject('AUTH_KAFKA_PRODUCER') private readonly authClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.authClient.connect();
  }

  async onModuleDestroy() {
    await this.authClient.close();
  }

  /**
   * Ends the caller's session, or every session on the account when
   * `allDevices` is set. The session id comes from the access token: the
   * refresh cookie is scoped to /auth, so it never reaches /admin/auth.
   */
  async logout(dto: LogoutDto) {
    console.log('DAta==============', dto);
    if (dto.allDevices) {
      void this.sharedService
        .deleteAllUserSessions(dto.user.sub)
        .catch((error) => {
          this.logger.error('Failed to revoke user sessions:', error);
        });
    } else if (dto.user.sessionId) {
      await this.sharedService.deleteSession(dto.user.sessionId, dto.user.sub);
    }

    this.logger.log(
      `Signed out ${dto.user.email}${dto.allDevices ? ' on all devices' : ''}`,
    );

    return {
      success: true,
      message: dto.allDevices
        ? 'Signed out on all devices.'
        : 'Signed out successfully.',
    };
  }
  /**
   * Final step of admin sign-in (after the password, or after 2FA): clears the
   * failed-login counter, starts a session and sets the refresh cookie.
   */

  async checkEmailMobile({
    email,
    mobileNumber,
    countryCode,
    role,
  }: CheckEmailMobileDto) {
    // The DTO guarantees email, or countryCode + mobileNumber together; both
    // may be sent, in which case each is checked.
    if (email) {
      const emailTaken = await this.sharedService.prisma.user.findUnique({
        where: { email_role: { email: email.trim().toLowerCase(), role } },
        select: { id: true },
      });
      if (emailTaken) {
        throw new ConflictException({
          code: 'ACCOUNT_ALREADY_EXISTS',
          message: 'Email already in use. Please enter another email address',
          nextStep: 'RETRY',
          field: 'email',
        });
      }
    }

    if (countryCode && mobileNumber) {
      const mobileTaken = await this.sharedService.prisma.user.findUnique({
        where: {
          countryCode_mobileNumber_role: {
            countryCode: countryCode.trim(),
            mobileNumber: mobileNumber.trim(),
            role,
          },
        },
        select: { id: true },
      });
      if (mobileTaken) {
        throw new ConflictException({
          code: 'ACCOUNT_ALREADY_EXISTS',
          message:
            'Mobile number already in use. Please enter another mobile number',
          nextStep: 'RETRY',
          field: 'phone',
        });
      }
    }

    const checked =
      email && countryCode && mobileNumber
        ? 'Email and mobile number are'
        : email
          ? 'Email is'
          : 'Mobile number is';

    return { success: true, message: `${checked} available.`, data: null };
  }

  async registerCustomer({
    email,
    password,
    mobileNumber,
    countryCode,
    ...rest
  }: CustomerRegisterDto): Promise<{
    success: boolean;
    message: string;
    data: {
      email: string;
      nextStep: string;
      expiresInSeconds?: number;
      resendAvailableInSeconds?: number;
    };
  }> {
    let user: PublicUser;
    email = email.trim().toLowerCase();
    mobileNumber = mobileNumber.trim();
    countryCode = countryCode.trim();

    try {
      const isExistUser = await this.sharedService.prisma.user.findFirst({
        where: {
          role: UserRole.CUSTOMER,
          OR: [{ email }, { countryCode, mobileNumber }],
        },
        select: {
          email: true,
          mobileNumber: true,
          countryCode: true,
          status: true,
          id: true,
          isEmailVerified: true,
        },
      });

      if (isExistUser) {
        if (!isExistUser.isEmailVerified && this.BY_PASS_EMAIL_VERIFICATION) {
          return {
            success: true,
            message: 'Please verify OTP!',
            data: {
              email,
              nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
            },
          };
        } else if (
          !isExistUser.isEmailVerified &&
          !this.BY_PASS_EMAIL_VERIFICATION
        ) {
          // first check is previous otp exist and valid.
          const isOtpExist = await this.sharedService.getOtpHash(
            OTP_TYPE.EMAIL_VERIFICATION,
            isExistUser.id,
          );

          // IF PREVIOUS OTP NOT EXIST THEN CREATE NEW ONE
          if (!isOtpExist) {
            const otp = await this.sharedService.generateOtp(
              OTP_TYPE.EMAIL_VERIFICATION,
              isExistUser.id,
            );
            this.logger.debug(`OTP for ${isExistUser.email}: ${otp}`);
          }
          return {
            success: true,
            message:
              'Verification code sent to your email. Please verify your email address.',
            data: {
              email: isExistUser.email,
              nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
              expiresInSeconds: 300,
              resendAvailableInSeconds: 60,
            },
          };
        }

        this.rejectExistingAccount(
          isExistUser,
          email,
          mobileNumber,
          countryCode,
        );
      }

      const passwordHash = await this.sharedService.hashPassword(password);

      user = await this.sharedService.prisma.user.create({
        data: {
          ...rest,
          email,
          mobileNumber,
          countryCode,
          passwordHash,
          status: UserStatus.ACTIVE,
          lastOnline: new Date(),
        },
        omit: { passwordHash: true },
      });
    } catch (error) {
      throw this.sharedService.translateKnownErrors(error);
    }

    if (!this.BY_PASS_EMAIL_VERIFICATION) {
      const otp = await this.sharedService.generateOtp(
        OTP_TYPE.EMAIL_VERIFICATION,
        user.id,
      );
      this.logger.debug(`OTP for ${user.email}: ${otp}`);
    }

    void this.sharedService.prisma.accountAnalytics
      .updateMany({
        where: {},
        data: {
          activeCustomer: { increment: 1 },
          totalCustomer: { increment: 1 },
        },
      })
      .catch((error) => {
        this.logger.error('Failed to increment active customer count', error);
      });

    const kafkaData = {
      userId: user.id,
      email: user.email,
      name: user?.lastName
        ? `${user?.firstName} ${user?.lastName}`
        : `${user?.firstName}`,
    };

    this.authClient.emit('stripe.create-customer', kafkaData);

    return {
      success: true,
      message: this.BY_PASS_EMAIL_VERIFICATION
        ? 'Account created successfully.'
        : 'Account created successfully. Verification code sent to your email.',
      data: {
        email: user.email,
        nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
        expiresInSeconds: 300,
        resendAvailableInSeconds: 60,
      },
    };
  }

  async resendOtp({ otpType, email }: { otpType: OTP_TYPE; email: string }) {
    try {
      // TO DO (use redis)
      this.logger.log('hit=========>');
      email = email.trim().toLowerCase();

      const isExistUser = await this.sharedService.prisma.user.findFirst({
        where: { email },
        select: {
          email: true,
          id: true,
          mobileNumber: true,
          countryCode: true,
          status: true,
          isEmailVerified: true,
        },
      });

      if (!isExistUser) {
        // 404, not 502: nothing failed upstream, the address is simply
        // not registered — and the client's next step is to sign up.
        throw new NotFoundException({
          code: 'ACCOUNT_NOT_FOUND',
          message: 'No account is registered with this email address.',
          nextStep: 'SIGN_UP',
        });
      } else {
        switch (isExistUser.status) {
          case UserStatus.BLOCKED:
            throw new ForbiddenException({
              code: 'ACCOUNT_SUSPENDED',
              message:
                'This account has been suspended and cannot be used to sign up again. Contact our support team if you believe this is a mistake.',
              nextStep: 'CONTACT_SUPPORT',
            });
          case UserStatus.DELETED:
            throw new GoneException({
              code: 'ACCOUNT_CLOSED',
              message:
                'This account was closed. Reset your password to reopen it, or contact our support team to sign up with these details again.',
              nextStep: 'RESTORE_ACCOUNT',
            });
          case UserStatus.ACTIVE:
            if (
              isExistUser.isEmailVerified &&
              otpType === OTP_TYPE.EMAIL_VERIFICATION
            ) {
              return {
                success: true,
                message:
                  'Your email is already verified. Please login your account',
              };
            }
        }
      }

      if (!this.BY_PASS_EMAIL_VERIFICATION) {
        const otp = await this.sharedService.generateOtp(
          otpType,
          isExistUser.id,
        );
        this.logger.debug(`OTP for ${isExistUser.email}: ${otp}`);
      }

      switch (otpType) {
        case OTP_TYPE.EMAIL_VERIFICATION:
          return {
            success: true,
            message: 'Email verification code sent successfully',
            data: {
              email: email,
              nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
            },
          };
        case OTP_TYPE.MOBILE_VERIFICATION:
          return {
            success: true,
            message: 'Otp sent successfully',
            data: { email: email, nextStep: 'OTP_SCREEN' },
          };
        case OTP_TYPE.PASSWORD_RESET:
          return {
            success: true,
            message: 'Password reset code sent successfully',
            data: { email: email, nextStep: NAVIGATION_SCREENS.PASSWORD_RESET },
          };
        default:
          throw new BadRequestException({
            code: 'INVALID_OTP_TYPE',
            message: `otpType must be one of: ${Object.values(OTP_TYPE).join(', ')}`,
            nextStep: 'RETRY',
          });
      }
    } catch (error) {
      throw this.sharedService.translateKnownErrors(error);
    }
  }

  async verifyOtp({
    otpType,
    email,
    otp,
    userAgent,
    platform,
    language,
  }: VerifyOtpDto) {
    email = email.trim().toLowerCase();
    otp = otp.trim();

    const user = await this.sharedService.prisma.user.findUnique({
      where: { email_role: { email, role: UserRole.CUSTOMER } },
      omit: { passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'ACCOUNT_NOT_FOUND',
        message: 'No account is registered with this email address.',
        nextStep: 'SIGN_UP',
      });
    }

    this.sharedService.assertAccountIsUsable(user.status);

    if (this.isAlreadyVerified(otpType, user)) {
      return this.verificationSucceeded(otpType, user, true);
    }

    if (!this.BY_PASS_EMAIL_VERIFICATION) {
      await this.sharedService.assertOtpIsValid(otpType, user.id, otp);
    }

    const applied = await this.markVerified(otpType, user.email);

    if (!applied) {
      return this.verificationSucceeded(otpType, user, true);
    }

    await this.sharedService.deleteOtp(otpType, user.id);

    this.logger.log(`Verified ${otpType} for ${user.email}`);

    const { accessToken, refreshToken } = await this.startSession(
      user,
      userAgent,
      platform,
      language,
      TokenPurpose.ACCESS,
    );

    return this.verificationSucceeded(
      otpType,
      user,
      false,
      accessToken,
      refreshToken,
    );
  }

  async forgotPassword({ email }: ForgotPasswordDto) {
    const account = await this.findCustomerForPasswordReset(email);
    const cooldown = await this.sharedService.otpResendCooldownRemaining(
      OTP_TYPE.PASSWORD_RESET,
      account.id,
    );

    if (cooldown > 0) {
      throw new HttpException(
        {
          code: 'OTP_RESEND_COOLDOWN',
          message: `A code was already sent. Request another in ${cooldown} second(s).`,
          nextStep: NAVIGATION_SCREENS.PASSWORD_RESET,
          expiresInSeconds: 300,
          retryAfterSeconds: 60,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = await this.sharedService.generateOtp(
      OTP_TYPE.PASSWORD_RESET,
      account.id,
    );

    // TO DO: send this to the address instead of logging it.
    this.logger.debug(
      `Password reset OTP for ${account.firstName} <${account.email}>: ${otp}`,
    );

    return {
      success: true,
      message: 'Password reset code sent to your email.',
      data: {
        email: account.email,
        nextStep: NAVIGATION_SCREENS.PASSWORD_RESET,
        expiresInSeconds: 300,
        resendAvailableInSeconds: 60,
      },
    };
  }

  async verifyPasswordResetOtp({ email, otp }: VerifyResetOtpDto) {
    const account = await this.findCustomerForPasswordReset(email);

    if (!this.BY_PASS_EMAIL_VERIFICATION) {
      await this.sharedService.assertOtpIsValid(
        OTP_TYPE.PASSWORD_RESET,
        account.id,
        otp.trim(),
      );
    }

    return {
      success: true,
      message: 'Code verified. Choose a new password.',
      data: { email: account.email, nextStep: 'RESET_PASSWORD' },
    };
  }

  async resetPassword({ email, otp, newPassword }: ResetPasswordDto) {
    const account = await this.findCustomerForPasswordReset(email);

    const otpWasChecked = !this.BY_PASS_EMAIL_VERIFICATION;
    if (otpWasChecked) {
      await this.sharedService.assertOtpIsValid(
        OTP_TYPE.PASSWORD_RESET,
        account.id,
        otp.trim(),
      );
    }

    const reusesCurrentPassword = await this.sharedService.comparePassword(
      newPassword,
      account.passwordHash!,
    );

    if (reusesCurrentPassword) {
      throw new BadRequestException({
        code: 'PASSWORD_REUSED',
        message: 'Your new password must be different from the current one.',
        nextStep: 'RETRY',
      });
    }

    const passwordHash = await this.sharedService.hashPassword(newPassword);

    await this.sharedService.prisma.user.update({
      where: { id: account.id },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(otpWasChecked && !account.isEmailVerified
          ? { isEmailVerified: true, emailVerifiedAt: new Date() }
          : {}),
      },
    });

    await this.sharedService.deleteOtp(OTP_TYPE.PASSWORD_RESET, account.id);

    void this.sharedService.deleteAllUserSessions(account.id).catch((error) => {
      this.logger.error('Failed to revoke user sessions:', error);
    });

    this.logger.log(`Password reset for ${account.email}`);

    return {
      success: true,
      message: 'Password updated successfully. Sign in with your new password.',
      data: { nextStep: NAVIGATION_SCREENS.LOGIN_SCREEN },
    };
  }

  private async findCustomerForPasswordReset(email: string): Promise<User> {
    const account = await this.sharedService.prisma.user.findFirst({
      where: {
        email: email.trim().toLowerCase(),
        role: UserRole.CUSTOMER,
        accountType: AccountType.NORMAL,
      },
    });

    if (!account) {
      throw new BadRequestException({
        code: 'ACCOUNT_NOT_EXISTS',
        message: `Account is not configured with this email.`,
        nextStep: 'FORGOT_PASSWORD',
      });
    }

    this.sharedService.assertAccountIsUsable(account.status);

    return account;
  }

  async google(dto: GoogleDto) {
    const result = await this.googleService.verifyGoogleToken(dto.idToken);
    const prisma = this.sharedService.prisma;
    const isAccountExist = await prisma.user.findUnique({
      where: {
        email_role_accountType: {
          email: result.email,
          role: UserRole.CUSTOMER,
          accountType: AccountType.GOOGLE,
        },
      },
    });

    if (isAccountExist) {
      if (isAccountExist.status !== UserStatus.ACTIVE) {
        switch (isAccountExist.status) {
          case UserStatus.BLOCKED:
            throw new BadRequestException(
              'Your account has been blocked. Please contact customer support for assistance.',
            );
            break;
          case UserStatus.DELETED:
            return await this.googleInitialAccountSetup(dto, result);
            break;
        }
      }

      const tokens = await this.startSession(
        isAccountExist,
        dto.userAgent,
        dto.platform,
        dto.language,
        TokenPurpose.ACCESS,
      );

      this.logger.log(`Signed in ${isAccountExist.email}`);

      return this.sharedService.serializeBigInt({
        success: true,
        data: {
          message: 'Signed in successfully.',
          userDetail: isAccountExist,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          nextStep: 'Home',
        },
      });
    } else {
      return await this.googleInitialAccountSetup(dto, result);
    }
  }

  async googleInitialAccountSetup(
    dto: GoogleDto,
    result: {
      googleId: string | null;
      email: string | null;
      isEmailVerified: boolean | null;
      avatarUrl: string | null;
      firstName: string | null;
      lastname?: string | null;
    },
  ) {
    if (!result?.email) throw new BadRequestException('Invalid Account.');
    const prisma = this.sharedService.prisma;
    const modifyAccount: any = {
      googleId: result.googleId,
      email: result.email,
      isEmailVerified: result.isEmailVerified,
      emailVerifiedAt: new Date(),
      avatarUrl: result.avatarUrl,
      firstName: result.firstName,
      lastName: result.lastname,
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
      accountType: AccountType.GOOGLE,
      agreeTerms: true,
    };

    const createAccount = await prisma.user.create({ data: modifyAccount });

    const kafkaData = {
      userId: createAccount.id,
      email: createAccount.email,
      name: createAccount?.lastName
        ? `${createAccount?.firstName} ${createAccount?.lastName}`
        : `${createAccount?.firstName}`,
    };

    this.authClient.emit('stripe.create-customer', kafkaData);

    void this.sharedService.prisma.accountAnalytics
      .updateMany({
        where: {},
        data: {
          activeCustomer: { increment: 1 },
          totalCustomer: { increment: 1 },
        },
      })
      .catch((error) => {
        this.logger.error('Failed to increment active customer count', error);
      });

    if (!this.BY_PASS_EMAIL_VERIFICATION) {
      const otp = await this.sharedService.generateOtp(
        OTP_TYPE.EMAIL_VERIFICATION,
        createAccount.id,
      );
      this.logger.debug(`OTP for ${createAccount.email}: ${otp}`);
    }

    if (!createAccount.isEmailVerified) {
      return {
        success: true,
        message:
          'Account created successfully. Verification code sent to your email.',
        data: {
          email: createAccount.email,
          nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
          expiresInSeconds: 300,
          resendAvailableInSeconds: 60,
        },
      };
    } else {
      const [tokens, publicUser] = await Promise.all([
        this.startSession(
          createAccount,
          dto.userAgent,
          dto.platform,
          dto.language,
          TokenPurpose.ACCESS,
        ),
        this.sharedService.prisma.user.update({
          where: { id: createAccount.id },
          data: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
          },
          omit: {
            passwordHash: true,
            failedLoginAttempts: true,
            lockedUntil: true,
            deletedAt: true,
          },
        }),
      ]);

      return this.sharedService.serializeBigInt({
        success: true,
        data: {
          message: 'Signed in successfully.',
          userDetail: publicUser,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          nextStep: 'Home',
        },
      });
    }
  }

  async login({
    email,
    countryCode,
    mobileNumber,
    password,
    userAgent,
    platform,
    language,
  }: LoginDto) {
    // The DTO guarantees email, or countryCode + mobileNumber together.
    const byEmail = !!email;
    const user = email
      ? await this.sharedService.prisma.user.findUnique({
          where: {
            email_role: {
              email: email.trim().toLowerCase(),
              role: UserRole.CUSTOMER,
            },
            accountType: AccountType.NORMAL,
          },
        })
      : countryCode && mobileNumber
        ? await this.sharedService.prisma.user.findUnique({
            where: {
              countryCode_mobileNumber_role: {
                countryCode: countryCode.trim(),
                mobileNumber: mobileNumber.trim(),
                role: UserRole.CUSTOMER,
              },
            },
          })
        : null;

    if (!user) {
      throw this.invalidCredentials(byEmail);
    }

    this.sharedService.assertAccountIsUsable(user.status);

    const passwordMatches = await this.sharedService.comparePassword(
      password,
      user.passwordHash!,
    );

    if (!passwordMatches) {
      await this.sharedService.handleFailedLoginAttempts(user.id);
    }

    // await this.sharedService.redisService.del(`customer-login-${user.id}`);

    if (!this.BY_PASS_EMAIL_VERIFICATION && !user.isEmailVerified) {
      await this.sendEmailVerificationOtp(user.id, user.email);
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message:
          'Verify your email address to continue. We have sent a verification code to it.',
        nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
        email: user.email,
        expiresInSeconds: 300,
        resendAvailableInSeconds: 60,
      });
    }

    if (this.BY_PASS_EMAIL_VERIFICATION && !user.isEmailVerified) {
      console.log('user=>');
      await this.sendEmailVerificationOtp(user.id, user.email);
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message:
          'Verify your email address to continue. We have sent a verification code to it.',
        nextStep: NAVIGATION_SCREENS.OTP_SCREEN_FOR_VERIFY_EMAIL,
        email: user.email,
        expiresInSeconds: 300,
        resendAvailableInSeconds: 60,
      });
    }

    const [tokens, publicUser] = await Promise.all([
      this.startSession(
        user,
        userAgent,
        platform,
        language,
        TokenPurpose.ACCESS,
      ),
      this.sharedService.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
        omit: {
          passwordHash: true,
          failedLoginAttempts: true,
          lockedUntil: true,
          deletedAt: true,
        },
      }),
    ]);

    this.logger.log(`Signed in ${user.email}`);

    return this.sharedService.serializeBigInt({
      success: true,
      data: {
        message: 'Signed in successfully.',
        userDetail: publicUser,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        nextStep: 'Home',
      },
    });
  }

  /** Re-issues a verification code, unless one went out inside the cooldown. */
  private async sendEmailVerificationOtp(userId: string, email: string) {
    const cooldown = await this.sharedService.otpResendCooldownRemaining(
      OTP_TYPE.EMAIL_VERIFICATION,
      userId,
    );

    if (cooldown > 0) {
      return;
    }

    const otp = await this.sharedService.generateOtp(
      OTP_TYPE.EMAIL_VERIFICATION,
      userId,
    );
    console.log('OTP============================>', otp);
  }

  /** 401 for both a missing account and a wrong password — deliberately identical. */
  private invalidCredentials(
    byEmail = true,
    nextStep = NAVIGATION_SCREENS.LOGIN_SCREEN,
  ): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_CREDENTIALS',
      message: byEmail
        ? 'That email address and password do not match.'
        : 'That phone number and password do not match.',
      nextStep: nextStep,
    });
  }

  /** Returns the new lock deadline when this attempt tripped the limit. */
  private async recordFailedLogin(
    userId: string,
    failedLoginAttempts: number,
  ): Promise<Date | null> {
    const attempts = failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_LOGIN_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(Date.now() + LOGIN_LOCK_DURATION_MS)
      : null;

    await this.sharedService.prisma.user.update({
      where: { id: userId },
      data: {
        // Zeroed on lock so the wait buys a fresh budget rather than one
        // attempt that re-locks immediately.
        failedLoginAttempts: shouldLock ? 0 : attempts,
        ...(shouldLock ? { lockedUntil } : {}),
      },
    });

    return lockedUntil;
  }

  async refresh(
    refreshToken: string | undefined,
    userAgent: string | undefined,
  ) {
    try {
      if (!refreshToken) {
        throw this.refreshRejected(
          'REFRESH_TOKEN_MISSING',
          'You are not signed in. Please sign in to continue.',
        );
      }

      let payload: RefreshTokenPayload;
      try {
        payload = await this.jwt.verifyAsync<RefreshTokenPayload>(
          refreshToken,
          { secret: this.refreshSecret },
        );
      } catch {
        throw this.refreshRejected(
          'REFRESH_TOKEN_INVALID',
          'Your session has expired. Please sign in again.',
        );
      }

      if (!payload.sessionId) {
        throw this.refreshRejected(
          'REFRESH_TOKEN_INVALID',
          'Your session has expired. Please sign in again.',
        );
      }

      let session = await this.sharedService.getSession(
        payload.sessionId,
        payload.sub,
      );

      if (!session || session?.userId !== payload.sub) {
        throw this.refreshRejected(
          'SESSION_EXPIRED',
          'Your session has ended. Please sign in again.',
        );
      }

      const user = await this.sharedService.prisma.user.findUnique({
        where: { id: payload.sub },
        omit: { passwordHash: false },
      });

      if (!user) {
        await this.sharedService.deleteSession(
          session.sessionId,
          session.userId,
        );
        throw this.refreshRejected(
          'SESSION_EXPIRED',
          'Your session has ended. Please sign in again.',
        );
      }

      this.sharedService.assertAccountIsUsable(user.status);

      const tokens = await this.issueTokens(
        user,
        session.sessionId,
        TokenPurpose.ACCESS,
      );
      const sessionData =
        await this.sharedService.prisma.userSessions.findUnique({
          where: { sessionId: session.sessionId },
        });
      await this.sharedService.cacheSession({
        sessionId: session.sessionId,
        userId: user.id,
        token: tokens.accessToken,
        userAgent: userAgent ?? session.userAgent,
        platform: sessionData?.platform,
        language: sessionData?.language,
      });

      return {
        success: true,
        message: 'Session refreshed.',
        data: { accessToken: tokens.accessToken, refreshToken: refreshToken },
      };
    } catch (error) {
      throw error;
    }
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...refreshCookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
  }

  private refreshRejected(code: string, message: string) {
    return new UnauthorizedException({ code, message, nextStep: 'SIGN_IN' });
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
      userAgent: userAgent,
      platform: platform,
      language: language,
    });

    return tokens;
  }

  private isAlreadyVerified(
    otpType: OTP_TYPE,
    user: Pick<User, 'isEmailVerified' | 'isMobileVerified'>,
  ): boolean {
    return otpType === OTP_TYPE.EMAIL_VERIFICATION
      ? user.isEmailVerified
      : user.isMobileVerified;
  }

  private async markVerified(
    otpType: OTP_TYPE,
    email: string,
  ): Promise<boolean> {
    const { count } =
      otpType === OTP_TYPE.EMAIL_VERIFICATION
        ? await this.sharedService.prisma.user.updateMany({
            where: { email, isEmailVerified: false },
            data: { isEmailVerified: true, emailVerifiedAt: new Date() },
          })
        : await this.sharedService.prisma.user.updateMany({
            where: { email, mobileVerifiedAt: null },
            data: { mobileVerifiedAt: new Date() },
          });

    return count > 0;
  }

  private verificationSucceeded(
    otpType: OTP_TYPE,
    user: PublicUser,
    alreadyDone: boolean,
    accessToken?: string,
    refreshToken?: string,
  ) {
    const subject =
      otpType === OTP_TYPE.EMAIL_VERIFICATION
        ? 'Email address'
        : 'Phone number';

    return this.sharedService.serializeBigInt({
      success: true,
      message: alreadyDone
        ? `${subject} is already verified. You can sign in.`
        : `${subject} verified successfully.`,
      data: alreadyDone
        ? { nextStep: 'Login' }
        : {
            userDetail: user,
            accessToken,
            refreshToken,
            nextStep: 'Dashboard',
          },
    });
  }

  private rejectExistingAccount(
    existing: Pick<User, 'email' | 'countryCode' | 'mobileNumber' | 'status'>,
    email: string,
    mobileNumber: string,
    countryCode: string,
  ): never {
    // Suspended and closed accounts answer the same way everywhere, so that
    // wording lives in SharedService. Both of those throw.
    this.sharedService.assertAccountIsUsable(existing.status);

    // Name the field that collided so the client can highlight that input
    // instead of marking the whole form as wrong.
    const emailTaken = existing.email === email;
    const phoneTaken = existing.mobileNumber === mobileNumber;
    const countryCodeTaken = existing.countryCode === countryCode;
    const field =
      emailTaken && phoneTaken && countryCodeTaken
        ? 'both'
        : phoneTaken && countryCodeTaken
          ? 'phone'
          : 'email';
    const label =
      field === 'both'
        ? 'email address and phone number'
        : field === 'email'
          ? 'email address'
          : 'phone number';

    throw new ConflictException({
      code: 'ACCOUNT_ALREADY_EXISTS',
      message: `An account with this ${label} already exists. Sign in instead, or reset your password if you have forgotten it.`,
      nextStep: 'SIGN_IN',
      field,
    });
  }

  private async issueTokens(
    user: { email: string; id: string; role: UserRole },
    sessionId: string,
    purpose?: string | TokenPurpose,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      purpose: purpose ?? TokenPurpose.ACCESS,
      sessionId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: ENVIRONMENT_VARIABLE.JWT_ACCESS_TTL || '15M',
      }),
      this.jwt.signAsync(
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
}
