import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { SharedService } from '../shared/shared.service';
import { LogoutDto } from './dto/logout.dto';
import { LoginDto } from './dto/login.dto';
import {
  ADDRESS_STATUS,
  SESSION_STATUS,
  UserRole,
  UserStatus,
} from '../../../../generated/prisma/enums';
import { User } from '../../../../generated/prisma/client';
import { TokenPurpose } from '../common/enum';
import { TempJwtPayload } from '../common/constants.type';
import { NAVIGATION_SCREENS } from '../common/constants';
import type { CustomerListType } from './types/customers-list';
import { DeactivateAccountDto } from './dto/account-status-update.dto';

@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  constructor(private readonly sharedService: SharedService) {}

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
      admin.passwordHash!,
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
    let query: any = { role: UserRole.CUSTOMER };
    if (dto?.search && dto?.search?.length > 0) {
      query.OR = [
        { firstName: { contains: dto.search, mode: 'insensitive' } },
        {
          lastName: {
            contains: dto.search,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: dto.search,
            mode: 'insensitive',
          },
        },
        {
          mobileNumber: {
            contains: dto.search,
          },
        },
      ];
    }
    let filter: any = {};
    if (dto.filters && Object.values(dto.filters).length > 0) {
      filter = await this.sharedService.cleanObjectEntries(dto.filters);
      query = { ...query, ...filter };
    }
    this.logger.log('query:', query);
    const [customers, count, analytics] = await Promise.all([
      prisma.user.findMany({
        where: query,
        orderBy: { createdAt: 'desc' },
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

  async updateAccountStatus(dto: DeactivateAccountDto) {
    const { status, userId } = dto;
    const prisma = this.sharedService.prisma;

    let message: any;
    const accountAnalysisData: any = {};

    switch (status) {
      case UserStatus.ACTIVE:
        message = 'Account has been activated successfully.';
        accountAnalysisData.activeCustomer = { increment: 1 };
        accountAnalysisData.blockedCustomer = { decrement: 1 };
        break;
      case UserStatus.BLOCKED:
        message = 'Account has been blocked successfully.';
        accountAnalysisData.blockedCustomer = { increment: 1 };
        accountAnalysisData.activeCustomer = { decrement: 1 };
        break;
      case UserStatus.DELETED:
        message = 'Account has been deleted successfully.';
        accountAnalysisData.deactivatedCustomer = { increment: 1 };
        accountAnalysisData.activeCustomer = { decrement: 1 };
        break;
      case UserStatus.INACTIVE:
        message = 'Account has been deactivated successfully.';
        break;
      default:
        throw new BadRequestException('Invalid status!');
    }

    const { count } = await prisma.user.updateMany({
      where: { id: userId },
      data: { status },
    });

    void prisma.accountAnalytics
      .updateMany({
        where: {},
        data: accountAnalysisData,
      })
      .catch((error) => {
        this.logger.error('Background Task Error:', error);
      });

    if (status === UserStatus.BLOCKED || status === UserStatus.DELETED) {
      void prisma.userSessions
        .updateMany({
          where: { userId: userId },
          data: { status: SESSION_STATUS.INACTIVE, inactiveAt: new Date() },
        })
        .catch((error) => {
          this.logger.error('Background Task Error:', error);
        });
    }

    if (!count) {
      throw new NotFoundException('Account not found.');
    }

    if (status !== UserStatus.ACTIVE) {
      void this.sharedService.deleteAllUserSessions(userId).catch((error) => {
        this.logger.error('Failed to revoke user sessions:', error);
      });
    }

    return {
      success: true,
      message: message,
    };
  }

  async customerDetails(dto: { id: string }) {
    const prisma = this.sharedService.prisma;

    const [details, addresses, activeSession] = await Promise.all([
      prisma.user.findUnique({
        where: { id: dto.id },
        omit: { passwordHash: true },
      }),
      prisma.userAddress.findMany({
        where: { userId: dto.id, status: ADDRESS_STATUS.ACTIVE },
        omit: {
          userId: true,
          longitude: true,
          latitude: true,
          updatedAt: true,
          createdAt: true,
        },
      }),
      prisma.userSessions.findMany({
        where: { userId: dto.id, status: SESSION_STATUS.ACTIVE },
      }),
    ]);

    return this.sharedService.serializeBigInt({
      success: true,
      data: {
        customer: details,
        addresses: addresses,
        activeSession: activeSession || [],
      },
    });
  }

  async signOut(dto: { id: string }) {
    console.log('DAta==============', dto);
    await this.sharedService.deleteAllUserSessions(dto.id).catch((error) => {
      this.logger.error('Failed to revoke user sessions:', error);
    });

    this.logger.log(`Signed out from all devices`);

    return {
      success: true,
      message: 'Signed out on all devices.',
    };
  }

  async revokeSession(dto: { sessionId: string; userId: string }) {
    this.logger.log(`Signed out from all devices`, dto);
    await this.sharedService.deleteSession(dto.sessionId, dto.userId);

    this.logger.log(`Session Revoked`);

    return {
      success: true,
      message: 'Session revoked successfully',
    };
  }
}
