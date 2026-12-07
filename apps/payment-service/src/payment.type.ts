import Stripe from 'stripe';
import { PaymentMethodType } from '../../../generated/prisma/enums';

export interface CreateCustomerIdEvent {
  userId: string;
  email: string;
  name?: string;
}

export interface updateCustomerEmailEvent {
  customerId: string;
  email: string;
}

export type PaymentSetupType = {
  userId: string;
  paymentMethodType: PaymentMethodType;
};

export type addPaymentMethod = {
  userId: string;
  paymentMethodId: string;
  setupIntentId: string;
};

export interface AddCardResponse {
  success: boolean;
  message: string;
  data: any;
}
