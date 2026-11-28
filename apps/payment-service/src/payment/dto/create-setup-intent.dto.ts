import { IsEnum } from 'class-validator';

export enum PaymentMethodType {
  CARD = 'card',
  ACH = 'us_bank_account',
}

export class CreateSetupIntentDto {
  @IsEnum(PaymentMethodType)
  paymentMethodType: PaymentMethodType;
}
