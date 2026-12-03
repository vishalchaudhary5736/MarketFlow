import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCustomerIdEvent,
  updateCustomerEmailEvent,
} from '../payment.type';

@Injectable()
export class StripeService {
  public readonly stripe: Stripe;
  private readonly logger = new Logger(StripeService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secretKey = this.configService.getOrThrow<string>(
      'SENDBOX_STRIPE_SECRET_KEY',
    );

    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY is missing');
    }
    this.stripe = new Stripe(secretKey);
  }

  async createCustomerId({
    userId,
    email,
    name,
  }: CreateCustomerIdEvent): Promise<string | null> {
    this.logger.log(`createCustomerId: user ${userId} `);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, stripeCustomerId: true },
    });

    if (!user) {
      this.logger.warn(`createCustomerId: user ${userId} not found, skipping`);
      return null;
    }

    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    const customer = await this.stripe.customers.create(
      { email, name, metadata: { userId } },
      { idempotencyKey: `create-customer-${userId}` },
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { stripeCustomerId: customer.id },
    });

    this.logger.log(`Stripe customer ${customer.id} created for ${userId}`);
    return customer.id;
  }

  async updateCustomerEmail({
    customerId,
    email,
  }: updateCustomerEmailEvent): Promise<string | null> {
    const customer = await this.stripe.customers.update(customerId, {
      email: email,
    });

    this.logger.log(`Stripe customer ${customer.id} updated`);
    return customer.id;
  }
}
