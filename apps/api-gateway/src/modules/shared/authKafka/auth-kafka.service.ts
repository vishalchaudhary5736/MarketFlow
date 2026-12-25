import { Inject, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { Observable } from 'rxjs';

export class AuthKafkaService implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject('AUTH_SERVICE') private readonly authClient: ClientKafka,
  ) {}

  private readonly topics = [
    'admin.auth.twoFaSetup',
    'admin.auth.logout',
    'admin.auth.verify2Fa',
    'admin.auth.register',
    'admin.auth.disableTwoFa',
    'admin.auth.twoFaConfirm',
    'admin.twofa.generateRecoverycode',
    'admin.auth.login',
    'admin.auth.changePassword',
    'admin.auth.me',
    'auth.google',
    'auth.register',
    'auth.login',
    'auth.logout',
    'auth.resend-otp',
    'auth.verify-reset-otp',
    'auth.refresh',
    'auth.reset-password',
    'auth.forgot-password',
    'auth.verify-otp',
    'users.generate-presigned-url',
    'users.update-profile',
    'users.add-address',
    'users.addresses-list',
    'users.set-default-address',
    'users.remove-address',
    'users.me',
    'users.update-address',
    'users.change-email',
    'users.verify-otp',
    'users.change-mobile',
    'users.chagne-email-status',
    'users.send-otp',
    'users.verify-changes',
    'admin.dashboard.customers',
    'admin.dashboard.update-status',
    'admin.dashboard.customer-detail',
    'admin.dashboard.customer-sign-out',
    'admin.dashboard.revoke-session',
  ];

  async onModuleInit() {
    this.topics.forEach((item: string) =>
      this.authClient.subscribeToResponseOf(item),
    );
    this.authClient.connect();
  }

  async onModuleDestroy() {
    this.authClient.close();
  }

  send<T = any, D = any>(pattern: string, data: D): Observable<T> {
    return this.authClient.send<T, D>(pattern, data);
  }
}
