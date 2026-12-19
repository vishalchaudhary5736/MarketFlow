import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { handleRpcError } from '../../common/utils/rpc-error.utils';
import { PaymentKafkaService } from '../shared/paymentKafka/payment.client';

@Injectable()
export class PaymentClientService {
  private readonly logger = new Logger(PaymentClientService.name);

  constructor(private readonly paymentClient: PaymentKafkaService) {}

  async setupIntent(dto: { paymentMethodType: string }, userId: String) {
    try {
      this.logger.log(`paymentMethodType => ${dto}`);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.paymentClient.send('payment.setup-intent', modifyData),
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

  async paymentMethod(
    dto: { paymentMethodId: string; setupIntentId: string },
    userId: String,
  ) {
    try {
      this.logger.log(`paymentMethodId => ${dto}`);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.paymentClient.send('payment.add-payment-method', modifyData),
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

  async paymentMethodList(dto: { paymentMethodType: string }, userId: String) {
    try {
      this.logger.log(`paymentMethodType =>`, dto);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.paymentClient.send('payment.payment-method-list', modifyData),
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

  async removePaymentMethod(dto: { id: string }, userId: String) {
    try {
      this.logger.log(`paymentMethodType => ${dto}`);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.paymentClient.send('payment.remove-payment-method', modifyData),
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

  async setDefaultPaymentMethod(dto: { id: string }, userId: String) {
    try {
      this.logger.log(`paymentMethodType =>`, dto);
      const modifyData = { ...dto, userId };

      const result = await firstValueFrom(
        this.paymentClient.send('payment.set-default-payment', modifyData),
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
