import {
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

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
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

  // Orders reference users, so rows are retired rather than removed.
  async softDelete(id: string): Promise<PublicUser> {
    await this.findOne(id);
    return this.sharedService.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'DELETED' },
      omit: { passwordHash: true },
    });
  }
}
