import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class CatalogClientService implements OnModuleInit, OnModuleDestroy {
  private readonly catalogApiSubscribtion = ['catalog.setup-intent'];
  private readonly logger = new Logger(CatalogClientService.name);

  constructor(
    @Inject('CATALOG_SERVICE') private readonly catalogClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.catalogApiSubscribtion.forEach((pattern) => {
      this.catalogClient.subscribeToResponseOf(pattern);
    });
    await this.catalogClient.connect();
  }

  async onModuleDestroy() {
    await this.catalogClient.close();
  }
}
