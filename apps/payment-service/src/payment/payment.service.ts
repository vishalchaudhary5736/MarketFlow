import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Stripe } from 'stripe';
import { StripeConnect } from '../shared/stipe.connect';
import { addPaymentMethod, PaymentSetupType } from '../payment.type';
import { PrismaService } from '../prisma/prisma.service';
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from '../../../../generated/prisma/enums';
import { Prisma } from '../../../../generated/prisma/client';

@Injectable()
export class PaymentService {
  public readonly stripe: Stripe;
  private readonly logger = new Logger(PaymentService.name);
  constructor(
    stripeService: StripeConnect,
    private readonly prisma: PrismaService,
  ) {
    this.stripe = stripeService.stripe;
  }
  async createSetupIntent({ userId, paymentMethodType }: PaymentSetupType) {
    this.logger.log('STEP 1: Request received', userId, paymentMethodType);

    try {
      this.logger.log('STEP 2: Fetching user from database');

      const userDetail = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          email: true,
          firstName: true,
          lastName: true,
          stripeCustomerId: true,
        },
      });

      this.logger.log('STEP 3: Database query completed');

      if (!userDetail) {
        throw new NotFoundException('User not found');
      }

      let customerId = userDetail.stripeCustomerId;

      if (!customerId) {
        this.logger.log('STEP 4: Creating Stripe customer');

        const stripeCustomer = await this.stripe.customers.create(
          {
            email: userDetail.email ?? undefined,
            name: [userDetail.firstName, userDetail.lastName]
              .filter(Boolean)
              .join(' '),
            metadata: { userId },
          },
          {
            idempotencyKey: `create-customer-${userId}`,
          },
        );

        customerId = stripeCustomer.id;

        this.logger.log('STEP 5: Stripe customer created');

        await this.prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId: customerId },
        });

        this.logger.log('STEP 6: Database updated');
      }

      this.logger.log('STEP 7: Creating SetupIntent');

      const setupIntent = await this.stripe.setupIntents.create({
        customer: customerId,
        allowed_payment_method_types: [paymentMethodType.toLowerCase()],
        usage: 'off_session',

        ...(paymentMethodType === PaymentMethodType.US_BANK_ACCOUNT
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
          : {
              payment_method_options: {
                card: {
                  request_three_d_secure: 'automatic',
                },
              },
            }),
      });

      this.logger.log('STEP 9: Returning response');

      return {
        success: true,
        message: 'Success',
        data: {
          setupIntentId: setupIntent.id,
          clientSecret: setupIntent.client_secret,
          paymentMethodType,
        },
      };
    } catch (error) {
      this.logger.error(
        'CreateSetupIntent failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  async addPaymentMethod({
    userId,
    paymentMethodId,
    setupIntentId,
  }: addPaymentMethod) {
    this.logger.log('STEP 1: Request received');

    try {
      this.logger.log('STEP 2: Fetching user from database');

      const [setupIntentDetail, paymentMethodDetail] = await Promise.all([
        this.stripe.setupIntents.retrieve(setupIntentId),
        this.stripe.paymentMethods.retrieve(paymentMethodId),
      ]);

      if (setupIntentDetail.status !== 'succeeded') {
        throw new BadRequestException({
          success: false,
          message: 'Payment method setup is not completed',
          code: 'SETUP_INTENT_INCOMPLETE',
          data: {
            status: setupIntentDetail.status,
          },
        });
      }

      const getCardDetail = await this.prisma.paymentMethod.findFirst({
        where: {
          userId,
          status: PaymentMethodStatus.ACTIVE,
          type:
            paymentMethodDetail.type === 'card'
              ? PaymentMethodType.CARD
              : PaymentMethodType.US_BANK_ACCOUNT,
        },
        select: { id: true },
      });

      const insertData: any = {
        stripeCustomerId: paymentMethodDetail.customer,
        stripeSetupIntentId: setupIntentId,
        userId: userId,
        isDefault: getCardDetail ? false : true,
        holderName: paymentMethodDetail.billing_details.name,
        status: PaymentMethodStatus.ACTIVE,
        billingCountry:
          paymentMethodDetail.billing_details?.address?.country ?? null,
      };

      if (paymentMethodDetail.type === 'card') {
        insertData.type = PaymentMethodType.CARD;
        insertData.fingerprint = paymentMethodDetail.card?.fingerprint;
        insertData.brand = paymentMethodDetail.card?.brand;
        insertData.expMonth = paymentMethodDetail.card?.exp_month;
        insertData.expYear = paymentMethodDetail.card?.exp_year;
        insertData.funding = paymentMethodDetail.card?.funding;
        insertData.billingCountry =
          paymentMethodDetail.billing_details?.address?.country ?? null;
        insertData.last4 = paymentMethodDetail?.card?.last4;
      } else {
        insertData.type = PaymentMethodType.US_BANK_ACCOUNT;
        insertData.fingerprint =
          paymentMethodDetail.us_bank_account?.fingerprint;
        insertData.bankName = paymentMethodDetail?.us_bank_account?.bank_name;
        insertData.accountType =
          paymentMethodDetail?.us_bank_account?.account_type;
        insertData.accountHolderType =
          paymentMethodDetail?.us_bank_account?.account_holder_type;
        insertData.last4 = paymentMethodDetail?.us_bank_account?.last4;
      }
      this.logger.log('STEP 7:  response', paymentMethodDetail);
      this.logger.log('STEP 8: Returning response', insertData);

      const insertPaymentMethod = await this.prisma.paymentMethod.upsert({
        where: { stripePaymentMethodId: paymentMethodId },
        create: { ...insertData, stripePaymentMethodId: paymentMethodId },
        update: insertData,
      });

      this.logger.log('STEP 9: Returning response', insertPaymentMethod);

      return {
        success: true,
        message: 'Success',
        data: insertPaymentMethod,
      };
    } catch (error) {
      this.logger.error(
        'CreateSetupIntent failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  async paymentMethodList({ userId, paymentMethodType }: PaymentSetupType) {
    this.logger.log('STEP 1: Request received');

    try {
      this.logger.log('STEP 2: Fetching user from database');

      const list = await this.prisma.paymentMethod.findMany({
        where: {
          userId: userId,
          type: paymentMethodType,
          status: PaymentMethodStatus.ACTIVE,
        },
        orderBy: { createdAt: 'desc' },
      });

      this.logger.log('STEP 3: Returning response', list);

      return {
        success: true,
        message: 'Success',
        data: list ?? [],
      };
    } catch (error) {
      this.logger.error(
        'list failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  async setDefaultPaymentMethod({
    userId,
    id,
  }: {
    userId: string;
    id: string;
  }) {
    this.logger.log('STEP 1: Request received');

    try {
      this.logger.log('STEP 2: Updating default payment method');

      await this.prisma.$transaction([
        // Reset previous default card
        this.prisma.paymentMethod.updateMany({
          where: {
            userId,
            status: PaymentMethodStatus.ACTIVE,
            type: PaymentMethodType.CARD,
            isDefault: true,
            id: {
              not: id,
            },
          },
          data: {
            isDefault: false,
          },
        }),

        // Set selected card as default
        this.prisma.paymentMethod.update({
          where: {
            id,
            userId,
            status: PaymentMethodStatus.ACTIVE,
            type: PaymentMethodType.CARD,
          },
          data: {
            isDefault: true,
          },
        }),
      ]);

      this.logger.log('STEP 3: Default payment method updated');

      return {
        success: true,
        message: 'Card successfully set as default',
      };
    } catch (error) {
      this.logger.error(
        'list failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }
  async deletePaymentMethod(data: { userId: string; id: string }) {
    this.logger.log('STEP 1: Request received');

    try {
      this.logger.log('STEP 2: Fetching user from database');

      const result = await this.prisma.paymentMethod.findFirst({
        where: {
          userId: data.userId,
          id: data.id,
        },
      });

      if (!result) {
        throw new NotFoundException({
          success: false,
          message: 'Card not found',
          code: 'NOT_FOUND',
        });
      }

      this.logger.log('STEP 3: Returning response', result);

      await this.stripe.paymentMethods.detach(result.stripePaymentMethodId);
      await this.prisma.paymentMethod.update({
        where: { id: data.id },
        data: {
          status: PaymentMethodStatus.REMOVED,
          isDefault: false,
        },
      });

      if (result?.isDefault) {
        const nextCard = await this.prisma.paymentMethod.findFirst({
          where: {
            userId: data.userId,
            status: PaymentMethodStatus.ACTIVE,
            type: PaymentMethodType.CARD,
          },
          orderBy: {
            createdAt: 'asc',
          },
          select: {
            id: true,
          },
        });

        if (nextCard) {
          await this.prisma.paymentMethod.update({
            where: {
              id: nextCard.id,
            },
            data: {
              isDefault: true,
            },
          });
        }
      }

      return {
        success: true,
        message: 'Payment method removed successfully',
      };
    } catch (error) {
      this.logger.error(
        'list failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }
}
