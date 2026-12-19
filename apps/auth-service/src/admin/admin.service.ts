import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { SharedService } from '../shared/shared.service';
import { LogoutDto } from './dto/logout.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole, UserStatus } from '../../../../generated/prisma/enums';
import { User } from '../../../../generated/prisma/client';
import { TokenPurpose } from '../common/enum';
import { TempJwtPayload } from '../common/constants.type';
import { NAVIGATION_SCREENS } from '../common/constants';
import type { CustomerListType } from './types/customers-list';

@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  constructor(private readonly sharedService: SharedService) {}

  async logout(dto: LogoutDto) {
    console.log('DAta==============', dto);
    if (dto.allDevices) {
      await this.sharedService.deleteAllUserSessions(dto.user.sub);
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

  async register(dto: LoginDto) {
    this.logger.log('register', dto);

    const admin = await this.sharedService.prisma.user.findUnique({
      where: {
        email_role: {
          email: dto.email,
          role: UserRole.ADMIN,
        },
      },
    });

    if (admin)
      throw new UnauthorizedException('Email already register with account');

    const passwordHash = await this.sharedService.hashPassword(dto.password);

    const modifyData = {
      email: dto.email,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      isEmailVerified: true,
      agreeTerms: true,
      passwordHash: passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      twoFactorEnabled: false,
      twoFactorSetupCompleted: false,
      lastOnline: new Date(),
    };

    const result = await this.sharedService.prisma.user.create({
      data: modifyData,
      omit: { passwordHash: true },
    });

    return this.sharedService.serializeBigInt({
      success: true,
      message: 'Registered successfully.',
      data: { ...result },
    });
  }

  async login(dto: LoginDto) {
    this.logger.log('Login', dto);

    const admin = await this.sharedService.prisma.user.findUnique({
      where: {
        email_role: {
          email: dto.email,
          role: UserRole.ADMIN,
        },
      },
    });

    if (!admin) throw new UnauthorizedException('Invalid email or password');
    if (admin.status !== UserStatus.ACTIVE) {
      await this.sharedService.handleInvalidStatus(admin.status);
    }

    await this.sharedService.checkFailedLoginLimits(admin.id);
    const isValidPassword = await this.sharedService.comparePassword(
      dto.password,
      admin.passwordHash,
    );

    if (!isValidPassword) {
      await this.sharedService.handleFailedLoginAttempts(admin.id);
    }

    await this.sharedService.redisService.del(`login:attemps:${admin.id}`);

    if (!admin.twoFactorEnabled) {
      return {
        success: true,
        message: 'Two factor authentication setup required.',
        data: {
          tempToken: await this.sharedService.signTempToken(
            admin,
            TokenPurpose.TWO_FA_SETUP,
          ),
          nextStep: NAVIGATION_SCREENS.TWO_FA_SETUP,
        },
      };
    }

    return {
      success: true,
      message: 'Two factor authentication required.',
      data: {
        tempToken: await this.sharedService.signTempToken(
          admin,
          TokenPurpose.TWO_FA_VERIFY,
        ),
        nextStep: NAVIGATION_SCREENS.TWO_FA_VERIFICATION,
      },
    };
  }

  async customers(dto: CustomerListType) {
    this.logger.log('Customer', dto);
    const skip = (dto.pageNo - 1) * dto.pageLimit;
    const prisma = this.sharedService.prisma;
    const query: any = { role: UserRole.CUSTOMER };
    const orderBy: any = {};
    const [customers, count, analytics] = await Promise.all([
      prisma.user.findMany({
        where: query,
        orderBy: orderBy,
        skip: skip,
        take: dto.pageLimit,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
          email: true,
          countryCode: true,
          mobileNumber: true,
          totalOrders: true,
          totalSpent: true,
          lastOrder: true,
          createdAt: true,
          status: true,
          isOnline: true,
        },
      }),
      prisma.user.count({ where: query }),
      prisma.accountAnalytics.findFirst(),
    ]);

    this.logger.log('Customers', customers);
    this.logger.log('count', count);
    this.logger.log('analytics', analytics);

    return this.sharedService.serializeBigInt({
      success: true,
      message: 'Success',
      data: {
        customerList: customers,
        customerCount: count,
        analytics: analytics,
      },
    });
  }
}
