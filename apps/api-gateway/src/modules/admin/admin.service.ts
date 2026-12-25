import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { customerListDto } from './dto/customer-list.dto';
import { firstValueFrom } from 'rxjs';
import { handleRpcError } from '../../common/utils/rpc-error.utils';
import { AuthKafkaService } from '../shared/authKafka/auth-kafka.service';
import { DeactivateAccountDto } from './dto/deactivate-account.dto';

@Injectable()
export class AdminService {
  public readonly logger = new Logger(AdminService.name);
  constructor(private readonly adminClient: AuthKafkaService) {}

  async customers(userId: string, dto: customerListDto) {
    try {
      this.logger.log('inside Customers ', dto);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.adminClient.send('admin.dashboard.customers', modifyData),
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

  async updateCustomerAccountStatus(dto: DeactivateAccountDto) {
    try {
      this.logger.log('Deactivated Account dto ', dto);
      const result = await firstValueFrom(
        this.adminClient.send('admin.dashboard.update-status', dto),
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
  async customerDetails(id: string) {
    try {
      this.logger.log('Customer Detail ', id);
      const result = await firstValueFrom(
        this.adminClient.send('admin.dashboard.customer-detail', { id }),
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

  async signOut(id: string) {
    try {
      this.logger.log('Customer  ', id);
      const result = await firstValueFrom(
        this.adminClient.send('admin.dashboard.customer-sign-out', { id }),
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

  async revokeSession(dto: { userId: string; sessionId: string }) {
    try {
      this.logger.log('session  ', dto);
      const result = await firstValueFrom(
        this.adminClient.send('admin.dashboard.revoke-session', dto),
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
