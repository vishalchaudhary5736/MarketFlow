import {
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

@Injectable()
export class UserClientService implements OnModuleInit, OnModuleDestroy {
  private readonly userApiSubscribtion = [
    'users.generate-presigned-url',
    'users.update-profile',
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
}
