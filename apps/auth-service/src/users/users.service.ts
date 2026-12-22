import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SharedService } from '../shared/shared.service';
import { PublicUser } from '../shared/shared.types';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PresignedUrlDto } from '../shared/dto/presignedUrl.dto';
import { UpdateProfile } from './dto/updateProfile.dto';
import { AddAddressDto } from './dto/add-address.dto';
import {
  ADDRESS_STATUS,
  UserRole,
  UserStatus,
} from '../../../../generated/prisma/enums';
import { Prisma } from '../../../../generated/prisma/client';
import { UpdateAddressDto } from './dto/update-address.dto';
import { ChangeEmailDto } from './dto/chagne-email.dto';
import { VerifyChangesDto } from './dto/verify-changes.dto';
import { ChangeMobileDto } from './dto/change-mobile.dto';
import { SendOtpDto } from './dto/send-otp.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly BY_PASS_EMAIL_VERIFICATION =
    (process.env.BY_PASS_EMAIL_VERIFICATION ?? 'true') === 'true';
  private readonly BY_PASS_MOBILE_VERIFICATION =
    (process.env.BY_PASS_MOBILE_VERIFICATION ?? 'true') === 'true';
  constructor(private readonly sharedService: SharedService) {}

  async skipProfile(userId: string, skip: boolean) {
    await this.sharedService.prisma.user.update({
      where: { id: userId },
      data: {
        isProfileSkip: skip,
      },
      select: {
        id: true,
        isProfileSkip: true,
      },
    });

    return {
      success: true,
      message: 'Success',
    };
  }

  async updateProfile(dto: UpdateProfile & { userId: string }) {
    const { dob, userId, avatarUrl, ...rest } = dto;

    let oldAvatarKey: string | null = null;

    this.logger.log(`Profile update initiated for user: ${userId}`);

    try {
      // 1. Validate new avatar
      if (avatarUrl) {
        this.logger.log(`Validating avatar for user: ${userId}`);

        const isValidUrl = await this.sharedService.isValidUrl(avatarUrl);

        if (!isValidUrl) {
          this.logger.warn(`Invalid avatar URL provided for user: ${userId}`);

          throw new BadRequestException('File does not exist in S3');
        }

        // 2. Get existing avatar
        const userDetail = await this.sharedService.prisma.user.findUnique({
          where: { id: userId },
          select: {
            avatarUrl: true,
          },
        });

        oldAvatarKey = userDetail?.avatarUrl ?? null;
      }

      // 3. Update profile
      this.logger.log(`Updating profile in database for user: ${userId}`);

      const result = await this.sharedService.prisma.user.update({
        where: { id: userId },
        data: {
          ...rest,
          ...(dob !== undefined && {
            dob: dob ? new Date(dob) : null,
          }),
          ...(avatarUrl !== undefined && { avatarUrl }),
        },
        omit: {
          passwordHash: true,
          failedLoginAttempts: true,
          lockedUntil: true,
          deletedAt: true,
        },
      });

      this.logger.log(`Profile updated successfully for user: ${userId}`);

      // 4. Delete old avatar if replaced
      if (oldAvatarKey && oldAvatarKey !== avatarUrl) {
        this.logger.log(`Deleting previous avatar for user: ${userId}`);

        this.sharedService
          .deleteFileFromS3(oldAvatarKey)
          .then(() => {
            this.logger.log(
              `Previous avatar deleted successfully for user: ${userId}`,
            );
          })
          .catch((error) => {
            this.logger.error(
              `Failed to delete previous avatar for user: ${userId}`,
              error.stack,
            );
          });
      }

      return this.sharedService.serializeBigInt({
        success: true,
        message: 'Profile updated successfully.',
        data: result,
      });
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(
        `Profile update failed for user: ${userId}`,
        error.stack,
      );

      throw new InternalServerErrorException(
        'Unable to update profile. Please try again later.',
      );
    }
  }

  async me(dto: { userId: string }) {
    const result = await this.sharedService.prisma.user.findUnique({
      where: { id: dto.userId },
      omit: {
        agreeTerms: true,
        passwordHash: true,
        isProfileSkip: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });
    return this.sharedService.serializeBigInt({
      success: true,
      message: 'Success',
      data: { userDetail: result },
    });
  }

  async generatePresignedUrl(dto: PresignedUrlDto & { userId: string }) {
    const uploadUrls = await this.sharedService.getUploadUrl(dto, dto.userId);
    return {
      success: true,
      message: 'Upload URLs generated successfully.',
      data: { uploadUrls },
    };
  }

  async create({
    password,
    email,
    ...rest
  }: CreateUserDto): Promise<PublicUser> {
    try {
      return await this.sharedService.prisma.user.create({
        data: {
          ...rest,
          email: email.toLowerCase(),
          passwordHash: await this.sharedService.hashPassword(password),
        },
        omit: { passwordHash: true },
      });
    } catch (error) {
      throw this.sharedService.translateKnownErrors(error);
    }
  }

  findAll(): Promise<PublicUser[]> {
    return this.sharedService.prisma.user.findMany({
      where: { deletedAt: null },
      omit: { passwordHash: true },
    });
  }

  async findOne(id: string): Promise<PublicUser> {
    const user = await this.sharedService.prisma.user.findFirst({
      where: { id, deletedAt: null },
      omit: { passwordHash: true },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'No user exists with this id.',
        action: 'RETRY',
        userId: id,
      });
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto): Promise<PublicUser> {
    await this.findOne(id);
    try {
      return await this.sharedService.prisma.user.update({
        where: { id },
        data: dto,
        omit: { passwordHash: true },
      });
    } catch (error) {
      throw this.sharedService.translateKnownErrors(error);
    }
  }

  async softDelete(id: string): Promise<PublicUser> {
    await this.findOne(id);
    return this.sharedService.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'DELETED' },
      omit: { passwordHash: true },
    });
  }

  async addAddress(data: AddAddressDto & { userId: string }) {
    const MAX_ADDRESS = 3;

    return this.sharedService.prisma.$transaction(
      async (tx) => {
        const addresses = await tx.userAddress.findMany({
          where: {
            userId: data.userId,
            status: ADDRESS_STATUS.ACTIVE,
          },
          select: {
            addressType: true,
          },
          take: MAX_ADDRESS,
        });

        if (addresses.length >= MAX_ADDRESS) {
          throw new BadRequestException(
            `You can add a maximum of ${MAX_ADDRESS} addresses`,
          );
        }
        if (addresses.length === 0) {
          data.isDefault = true;
        }

        const isExistAddress = addresses.some(
          (address) => address.addressType === data.addressType,
        );

        if (isExistAddress) {
          throw new BadRequestException(
            'Address with the same type already exists',
          );
        }

        const isDefault = addresses.length === 0 || data.isDefault === true;

        if (isDefault && addresses.length > 0) {
          await tx.userAddress.updateMany({
            where: {
              userId: data.userId,
              status: ADDRESS_STATUS.ACTIVE,
              isDefault: true,
            },
            data: {
              isDefault: false,
            },
          });
        }

        // Create new address
        await tx.userAddress.create({
          data: {
            ...data,
            isDefault,
          },
        });

        return {
          success: true,
          message: 'Address added successfully',
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  async addressList(data: { userId: string }) {
    const result = await this.sharedService.prisma.userAddress.findMany({
      where: { userId: data.userId, status: ADDRESS_STATUS.ACTIVE },
      orderBy: { createdAt: 'asc' },
    });

    return { success: true, data: result };
  }

  async setDefaultAddress(data: { userId: string; id: string }) {
    return this.sharedService.prisma.$transaction(async (tx) => {
      const address = await tx.userAddress.findFirst({
        where: {
          id: data.id,
          userId: data.userId,
          status: ADDRESS_STATUS.ACTIVE,
        },
        select: { id: true, isDefault: true },
      });
      if (!address) {
        throw new NotFoundException('Address not found');
      }

      if (address.isDefault) {
        return {
          success: true,
          message: 'Address is already set as default',
        };
      }

      await tx.userAddress.updateMany({
        where: {
          userId: data.userId,
          status: ADDRESS_STATUS.ACTIVE,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });

      await tx.userAddress.update({
        where: {
          id: data.id,
          userId: data.userId,
          status: ADDRESS_STATUS.ACTIVE,
        },
        data: {
          isDefault: true,
        },
      });

      return {
        success: true,
        message: 'Address set as default',
      };
    });
  }

  async removeAddress(data: { userId: string; id: string }) {
    return this.sharedService.prisma.$transaction(async (tx) => {
      const address = await tx.userAddress.findFirst({
        where: {
          id: data.id,
          userId: data.userId,
          status: ADDRESS_STATUS.ACTIVE,
        },
        select: { id: true, isDefault: true },
      });
      if (!address) {
        throw new NotFoundException('Address not found');
      }

      await tx.userAddress.update({
        where: { id: data.id },
        data: { status: ADDRESS_STATUS.REMOVED, isDefault: false },
      });

      if (address.isDefault) {
        const nextAddress = await tx.userAddress.findFirst({
          where: {
            userId: data.userId,
            status: ADDRESS_STATUS.ACTIVE,
          },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        });
        if (nextAddress) {
          await tx.userAddress.update({
            where: { id: nextAddress.id },
            data: { isDefault: true },
          });
        }
      }

      return { success: true, message: 'Address removed successfully' };
    });
  }

  async updateAddress(data: {
    userId: string;
    id: string;
    updatedData: UpdateAddressDto;
  }) {
    return this.sharedService.prisma.$transaction(async (tx) => {
      const address = await tx.userAddress.findUnique({
        where: {
          id: data.id,
        },
        select: { id: true, isDefault: true },
      });
      if (!address) {
        throw new NotFoundException('Address not found');
      }

      await tx.userAddress.update({
        where: { id: data.id },
        data: { ...data.updatedData },
      });

      if (data?.updatedData?.isDefault) {
        await tx.userAddress.updateMany({
          where: {
            userId: data.userId,
            status: ADDRESS_STATUS.ACTIVE,
            id: { not: data.id },
          },
          data: { isDefault: false },
        });
      }

      return { success: true, message: 'Address updated successfully' };
    });
  }

  async changeEmail(data: ChangeEmailDto) {
    this.logger.log('Change Email:', data);
    const isExistOtpCache = await this.changeEmailStatus({
      userId: data.userId,
      changesType: 'EMAIL',
    });
    if (isExistOtpCache?.data?.pending) {
      return { success: true, message: 'OTP sent to your new email address.' };
    }
    const userData = await this.sharedService.prisma.user.findUnique({
      where: { id: data.userId },
      select: { passwordHash: true },
    });
    if (!userData) throw new NotFoundException('Invalid userId.');

    const [isValidPassword, isEmailExist] = await Promise.all([
      this.sharedService.comparePassword(data.password, userData.passwordHash!),
      this.sharedService.prisma.user.findFirst({
        where: {
          email: data.newEmail,
          status: UserStatus.ACTIVE,
          role: UserRole.CUSTOMER,
        },
      }),
    ]);
    if (!isValidPassword) throw new BadRequestException('Wrong Password');
    if (isEmailExist)
      throw new BadRequestException(
        'Email already registered. try another email address.',
      );

    if (!this.BY_PASS_EMAIL_VERIFICATION) {
      await this.sharedService.changeEmailRedis(data);
    }

    return { success: true, message: 'OTP sent to your new email address.' };
  }
  async changeMobile(data: ChangeMobileDto) {
    this.logger.log('Change Mobile:', data);

    const userData = await this.sharedService.prisma.user.findUnique({
      where: { id: data.userId },
      select: { passwordHash: true, mobileNumber: true, countryCode: true },
    });
    if (!userData) throw new NotFoundException('Invalid userId.');

    if (userData?.countryCode) {
      if (
        userData?.countryCode === data.countryCode &&
        userData.mobileNumber === data.mobileNumber
      ) {
        throw new BadRequestException(
          "New phone number can't be same as old phone number",
        );
      }
    }

    const isExistOtpCache = await this.changeEmailStatus({
      userId: data.userId,
      changesType: 'MOBILE',
    });
    if (isExistOtpCache?.data?.pending) {
      return { success: true, message: 'OTP sent to your new phone number.' };
    }

    const isExistUser = await this.sharedService.prisma.user.findFirst({
      where: {
        mobileNumber: data.mobileNumber,
        countryCode: data.countryCode,
        status: UserStatus.ACTIVE,
        role: UserRole.CUSTOMER,
      },
    });

    if (isExistUser)
      throw new BadRequestException(
        'Phone number already registered. try another phone number.',
      );

    if (!this.BY_PASS_MOBILE_VERIFICATION) {
      await this.sharedService.changeMobileRedis(data);
    }

    return {
      success: true,
      message: 'OTP sent to your new mobile number through SMS.',
    };
  }

  async changeEmailStatus(data: {
    userId: string;
    changesType: 'MOBILE' | 'EMAIL';
  }) {
    this.logger.log('ChangeEmailStatus:', data);
    const cacheData = await this.sharedService.checkEmailChangeStatus(
      data.userId,
      data.changesType,
    );
    this.logger.log('cacheData:', cacheData);
    if (cacheData?.remainingTTL && cacheData?.fetchRecord) {
      return {
        success: true,
        data: {
          pending: true,
          ...(cacheData?.fetchRecord?.newEmail
            ? { newEmail: cacheData?.fetchRecord?.newEmail }
            : {
                mobileNumber: cacheData?.fetchRecord?.mobileNumber,
                countryCode: cacheData?.fetchRecord?.countryCode,
              }),
          expiresIn: cacheData?.remainingTTL,
          durationType: 'minutes',
        },
      };
    }
    return {
      success: true,
      data: {
        pending: false,
      },
    };
  }
  async verifyChanges(data: VerifyChangesDto) {
    try {
      this.logger.log('ChangeEmailStatus:', data);

      if (!this.BY_PASS_EMAIL_VERIFICATION) {
        const cacheData = await this.sharedService.verifyOtp(
          data.otpType,
          data.otp,
          data.userId,
        );
        if (cacheData?.success) {
          if (!cacheData?.data?.isvalidOtp) {
            return { success: true, message: 'Invalid OTP. Please try again.' };
          }
        } else {
          return { success: false, message: 'OTP expired. Generate new OTP.' };
        }
      }

      type modifyChangesType = {
        mobileNumber?: string;
        isMobileVerified?: boolean;
        mobileVerifiedAt?: Date;
        email?: string;
        countryCode?: string;
        emailVerifiedAt?: Date;
        isEmailVerified?: boolean;
      };
      const modifyChanges: modifyChangesType = {};
      if (data.otpType === 'MOBILE') {
        modifyChanges.mobileNumber = data.mobileNumber;
        modifyChanges.isMobileVerified = true;
        modifyChanges.mobileVerifiedAt = new Date();
        modifyChanges.countryCode = data.countryCode;
      } else {
        modifyChanges.email = data.email;
        modifyChanges.emailVerifiedAt = new Date();
        modifyChanges.isEmailVerified = true;
      }

      this.logger.warn('ModifyChagnes:', modifyChanges);

      await this.sharedService.prisma.user.update({
        where: { id: data.userId },
        data: modifyChanges,
      });

      return {
        success: true,
        message:
          data.otpType === 'MOBILE'
            ? 'Mobile number changed successfully.'
            : 'Email changed successfully',
      };
    } catch (error) {
      this.logger.error('VerifyChanges:', error);
      throw new InternalServerErrorException(error);
    }
  }

  async sendOtp(data: SendOtpDto) {
    try {
      this.logger.log('sendOtp:', data);

      const isExist = await this.sharedService.prisma.user.findUnique({
        where: {
          id: data.userId,
        },
        omit: { passwordHash: true },
      });

      if (!isExist) {
        throw new NotFoundException('Invalid userId. User not found');
      }

      if (
        !this.BY_PASS_EMAIL_VERIFICATION ||
        !this.BY_PASS_MOBILE_VERIFICATION
      ) {
        await this.sharedService.sendOtp(data);
      }

      return {
        success: true,
        message:
          data.otpType === 'MOBILE'
            ? 'OTP sent to your phone number through SMS. Please verify it.'
            : 'OTP sent to your email address. Please verify it.',
      };
    } catch (error) {
      this.logger.error('VerifyChanges:', error);
      throw new InternalServerErrorException(error);
    }
  }
  async verifyOtp(data: SendOtpDto & { otp: string }) {
    try {
      this.logger.log('verifyOtp:', data);

      const isExist = await this.sharedService.prisma.user.findUnique({
        where: {
          id: data.userId,
        },
        omit: { passwordHash: true },
      });

      if (!isExist) {
        throw new NotFoundException('Invalid userId. User not found');
      }

      if (
        !this.BY_PASS_EMAIL_VERIFICATION ||
        !this.BY_PASS_MOBILE_VERIFICATION
      ) {
        const result = await this.sharedService.verifyOtpResult(data);
        if (result?.success) {
          if (!result?.data?.isValid) {
            throw new BadRequestException({
              code: 'INVALID_OTP',
              message: 'Incorrect OTP. Please try again.',
            });
          }
        } else {
          throw new BadRequestException({
            code: 'OTP_EXPIRED',
            message: 'Your OTP has expired. Please request a new OTP.',
          });
        }
      }
      type modifyChangesType = {
        isMobileVerified?: boolean;
        mobileVerifiedAt?: Date;
        emailVerifiedAt?: Date;
        isEmailVerified?: boolean;
      };
      const modifyChanges: modifyChangesType = {};
      if (data.otpType === 'MOBILE') {
        modifyChanges.isMobileVerified = true;
        modifyChanges.mobileVerifiedAt = new Date();
      } else {
        modifyChanges.emailVerifiedAt = new Date();
        modifyChanges.isEmailVerified = true;
      }

      this.logger.warn('ModifyChagnes:', modifyChanges);

      await this.sharedService.prisma.user.update({
        where: { id: data.userId },
        data: modifyChanges,
      });

      return {
        success: true,
        message:
          data.otpType === 'MOBILE'
            ? 'Phone number verified successfully.'
            : 'Email address verified successfully.',
      };
    } catch (error) {
      this.logger.error('VerifyChanges:', error);
      throw new InternalServerErrorException(error);
    }
  }
}
