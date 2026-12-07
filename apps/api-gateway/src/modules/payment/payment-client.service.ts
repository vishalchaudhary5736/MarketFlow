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

@Injectable()
export class PaymentClientService implements OnModuleInit, OnModuleDestroy {
  private readonly paymentApiSubscribtion = [
    'payment.setup-intent',
    'payment.add-payment-method',
    'payment.payment-method-list',
    'payment.remove-payment-method',
    'payment.set-default-payment',
  ];
  private readonly logger = new Logger(PaymentClientService.name);

  constructor(
    @Inject('PAYMENT_SERVICE') private readonly paymentClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.paymentApiSubscribtion.forEach((pattern) => {
      this.paymentClient.subscribeToResponseOf(pattern);
    });
    await this.paymentClient.connect();
  }

  async onModuleDestroy() {
    await this.paymentClient.close();
  }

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
