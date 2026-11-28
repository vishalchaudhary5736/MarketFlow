import { BadRequestException, Injectable } from '@nestjs/common';
import { StripeService } from '../stripe/stipe.service';
import { PaymentMethodType } from './dto/create-setup-intent.dto';

@Injectable()
export class PaymentService {
  constructor(private readonly stripeService: StripeService) {}

  async createSetupIntent(
    customerId: string,
    paymentMethodType: PaymentMethodType,
  ) {
    const stripe = this.stripeService.stripe;

    if (!Object.values(PaymentMethodType).includes(paymentMethodType)) {
      throw new BadRequestException('Invalid payment method');
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      allowed_payment_method_types: [paymentMethodType],
      usage: 'off_session',
      ...(paymentMethodType === PaymentMethodType.ACH
        ? {
            payment_method_options: {
              us_bank_account: {
                financial_connections: {
                  permissions: ['payment_method'],
                },
                verification_method: 'automatic',
              },
            },
          }
        : {}),
    });

    return {
      setupIntentId: setupIntent.id,
      clientSecret: setupIntent.client_secret,
      paymentMethodType,
    };
  }
}
