import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCustomerIdEvent,
  updateCustomerEmailEvent,
} from '../payment.type';
import { StripeConnect } from '../shared/stipe.connect';

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe;

  constructor(
    private readonly prisma: PrismaService,
    stripeService: StripeConnect,
  ) {
    this.stripe = stripeService.stripe;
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
