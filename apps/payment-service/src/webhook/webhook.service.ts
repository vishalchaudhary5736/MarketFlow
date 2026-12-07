import { Injectable, BadRequestException, Logger } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { StripeConnect } from '../shared/stipe.connect';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private readonly stripe: Stripe;

  constructor(
    stripeConnect: StripeConnect,
    private readonly configService: ConfigService,
  ) {
    this.stripe = stripeConnect.stripe;
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        this.configService.getOrThrow<string>('SENDBOX_STRIPE_SECRET_KEY'),
      );
    } catch (error) {
      this.logger.error('Stripe signature verification failed');

      throw new BadRequestException('Invalid Stripe webhook signature');
    }

    this.logger.log('Error===============================', event);

    switch (event.type) {
      case 'setup_intent.succeeded': {
        const setupIntent = event.data.object as Stripe.SetupIntent;

        await this.handleSetupIntentSucceeded(setupIntent);
        break;
      }

      case 'setup_intent.setup_failed': {
        const setupIntent = event.data.object as Stripe.SetupIntent;

        this.logger.warn(`Setup failed: ${setupIntent.id}`);
        break;
      }

      case 'payment_intent.processing': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        this.logger.log(`Payment processing: ${paymentIntent.id}`);
        break;
      }

      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        await this.handlePaymentSucceeded(paymentIntent);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;

        await this.handlePaymentFailed(paymentIntent);
        break;
      }

      default:
        this.logger.log(`Unhandled Stripe event: ${event.type}`);
    }

    return { received: true };
  }

  private async handleSetupIntentSucceeded(setupIntent: Stripe.SetupIntent) {
    const paymentMethodId = setupIntent.payment_method;

    this.logger.log(`Payment method setup succeeded: ${paymentMethodId}`);
  }

  private async handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    this.logger.log(`Payment succeeded: ${paymentIntent.id}`);
  }

  private async handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
    this.logger.warn(`Payment failed: ${paymentIntent.id}`);
  }
}
