import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { KAFKA_SERVICE } from '../../../common/utils/constant';
import { ClientKafka } from '@nestjs/microservices';
import { Observable } from 'rxjs';

@Injectable()
export class PaymentKafkaService implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject(KAFKA_SERVICE.PAYMENT_SERVICE)
    private readonly paymentClient: ClientKafka,
  ) {}
  private readonly KafkaTopics = [
    'payment.setup-intent',
    'payment.add-payment-method',
    'payment.payment-method-list',
    'payment.remove-payment-method',
    'payment.set-default-payment',
  ];

  onModuleInit() {
    this.KafkaTopics.forEach((item: string) => {
      this.paymentClient.subscribeToResponseOf(item);
    });
    this.paymentClient.connect();
  }
  onModuleDestroy() {
    this.paymentClient.close();
  }
  send<T = any, D = any>(pattern: string, data: D): Observable<T> {
    return this.paymentClient.send<T, D>(pattern, data);
  }
}
