import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import type { CreateCustomerIdEvent } from '../payment.type';
import { StripeService } from './stipe.service';

@Controller()
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @EventPattern('stripe.create-customer')
  async createStripeCustomer(@Payload() data: CreateCustomerIdEvent) {
    return this.stripeService.createCustomerId(data);
  }
}
