import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { KAFKA_SERVICE } from '../../../common/utils/constant';
import { Observable } from 'rxjs';

@Injectable()
export class CatalogKafkaService implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject(KAFKA_SERVICE.CATALOG_SERVICE) private readonly client: ClientKafka,
  ) {}

  private readonly KafkaTopic = [];

  async onModuleInit() {
    this.KafkaTopic.forEach((item: string) => {
      this.client.subscribeToResponseOf(item);
    });
    this.client.connect();
  }
  async onModuleDestroy() {
    this.client.close();
  }

  send<T = any, D = any>(pattern: string, data: D): Observable<T> {
    return this.client.send<T, D>(pattern, data);
  }
}
