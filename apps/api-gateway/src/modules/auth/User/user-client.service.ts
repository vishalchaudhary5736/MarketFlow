import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { PresignedUrlDto } from '../../../common/dto/presignedUrl.dto';
import { firstValueFrom } from 'rxjs';
import { handleRpcError } from '../../../common/utils/rpc-error.utils';
import { UpdateProfile } from '../../../common/dto/updateProfile.dto';
import { AddAddressDto } from '../../../common/dto/add-address.dto';
import { UpdateAddressDto } from '../../../common/dto/update-address.dto';
import { ChangeEmailDto } from '../../../common/dto/change-email.dto';
import { VerifyChangesDto } from '../../../common/dto/verify-changes.dto';

@Injectable()
export class UserClientService implements OnModuleInit, OnModuleDestroy {
  private readonly userApiSubscribtion = [
    'users.generate-presigned-url',
    'users.update-profile',
    'users.add-address',
    'users.addresses-list',
    'users.set-default-address',
    'users.remove-address',
    'users.update-address',
    'users.change-email',
    'users.chagne-email-status',
    'users.verify-changes',
  ];

  private readonly logger = new Logger(UserClientService.name);
  constructor(
    @Inject('AUTH_SERVICE') private readonly userClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.userApiSubscribtion.forEach((pattern) => {
      this.userClient.subscribeToResponseOf(pattern);
    });
    await this.userClient.connect;
  }

  async onModuleDestroy() {
    await this.userClient.close();
  }

  async generatePresignedUrl(dto: PresignedUrlDto, userId: String) {
    try {
      this.logger.log(`Presigned Url => ${dto.files.map((item) => item)}`);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.userClient.send('users.generate-presigned-url', modifyData),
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

  async updateProfile(dto: UpdateProfile, userId: String) {
    try {
      this.logger.log(`Update Profile picture ${JSON.stringify(dto)}`);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.userClient.send('users.update-profile', modifyData),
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

  async addAddress(dto: AddAddressDto, userId: String) {
    try {
      this.logger.log(`Add Address  `, dto);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.userClient.send('users.add-address', modifyData),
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

  async Address(userId: String) {
    try {
      this.logger.log(`Address  `, userId);
      const modifyData = { userId };

      const result = await firstValueFrom(
        this.userClient.send('users.addresses-list', modifyData),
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

  async setDefaultAddress(id: string, userId: String) {
    try {
      this.logger.log(`id  `, id);
      const modifyData = { userId, id: id };

      const result = await firstValueFrom(
        this.userClient.send('users.set-default-address', modifyData),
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

  async removeAddress(id: string, userId: String) {
    try {
      this.logger.log(`id  `, id);
      const modifyData = { userId, id: id };

      const result = await firstValueFrom(
        this.userClient.send('users.remove-address', modifyData),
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

  async updateAddress(id: string, dto: UpdateAddressDto, userId: string) {
    try {
      this.logger.log(`id  `, id);
      const modifyData = { userId, id, updatedData: dto };

      const result = await firstValueFrom(
        this.userClient.send('users.update-address', modifyData),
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

  async emailChangeStatus(userId: string) {
    try {
      this.logger.log(`id  `, userId);
      const modifyData = { userId };

      const result = await firstValueFrom(
        this.userClient.send('users.chagne-email-status', modifyData),
      );

      this.logger.log('result:', result);

      if (!result || result.success !== true) {
        this.logger.error('Invalid response received from Auth service');
        throw new InternalServerErrorException(
          'Invalid response from authentication service',
        );
      }

      return result;
      return {
        success: true,
        data: {
          newEmail: 'vishalchaudhary3815@gmail.com',
          pending: true,
          expiresIn: 10,
          durationType: 'minutes',
        },
      };
    } catch (error) {
      handleRpcError(error, this.logger);
    }
  }

  async emailChange(userId: string, email: string, dto: ChangeEmailDto) {
    try {
      this.logger.log(`id  `, userId);
      if (email !== dto.email) {
        throw new BadRequestException('Invalid old email.');
      }
      const modifyData = { userId, ...dto };

      const result = await firstValueFrom(
        this.userClient.send('users.change-email', modifyData),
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
  async verifyChanges(userId: string, email: string, dto: VerifyChangesDto) {
    try {
      this.logger.log(`id  `, userId);
      if (email === dto.email) {
        throw new BadRequestException('Invalid new email.');
      }
      const modifyData = { userId, ...dto };

      const result = await firstValueFrom(
        this.userClient.send('users.verify-changes', modifyData),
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
}
