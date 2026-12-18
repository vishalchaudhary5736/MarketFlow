import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { REDIS_CLIENT } from './redis.constants';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  constructor(@Inject(REDIS_CLIENT) private readonly redisClient: Redis) {}

  async set(key: string, value: string, ttl?: number) {
    if (ttl !== undefined) {
      return this.redisClient.set(key, value, 'EX', ttl);
    }
    return this.redisClient.set(key, value);
  }

  getClient() {
    return this.redisClient;
  }

  async get(key: string) {
    return this.redisClient.get(key);
  }

  async del(key: string) {
    return this.redisClient.del(key);
  }

  async exists(key: string) {
    return this.redisClient.exists(key);
  }

  async expire(key: string, seconds: number) {
    return this.redisClient.expire(key, seconds);
  }

  async setJson<T>(key: string, value: T, ttl?: number) {
    return this.set(key, JSON.stringify(value), ttl);
  }

  async getJson<T>(key: string): Promise<null | string> {
    const value = await this.get(key);
    return value === null ? null : JSON.parse(value);
  }
  async onModuleDestroy() {
    await this.redisClient.quit();
  }
}
