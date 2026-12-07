import { Controller } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type {
  AddCardResponse,
  addPaymentMethod,
  PaymentSetupType,
} from '../payment.type';

@Controller()
export class PaymentController {
  constructor(private readonly paymentMethodService: PaymentService) {}

  @MessagePattern('payment.setup-intent')
  async createSetupIntent(@Payload() data: PaymentSetupType) {
    return this.paymentMethodService.createSetupIntent(data);
  }

  @MessagePattern('payment.add-payment-method')
  async addPaymentMethod(@Payload() data: addPaymentMethod) {
    return this.paymentMethodService.addPaymentMethod(data);
  }

  @MessagePattern('payment.payment-method-list')
  async paymentMethodList(@Payload() data: PaymentSetupType) {
    return this.paymentMethodService.paymentMethodList(data);
  }
  @MessagePattern('payment.remove-payment-method')
  async deletePaymentMethod(@Payload() data: { userId: string; id: string }) {
    return this.paymentMethodService.deletePaymentMethod(data);
  }
  @MessagePattern('payment.set-default-payment')
  async setDefaultPaymentMethod(
    @Payload() data: { userId: string; id: string },
  ) {
    return this.paymentMethodService.setDefaultPaymentMethod(data);
  }
}
