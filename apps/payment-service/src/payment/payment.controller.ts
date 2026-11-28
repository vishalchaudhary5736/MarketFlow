import { Body, Controller, Post, Req } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { CreateSetupIntentDto } from './dto/create-setup-intent.dto';

@Controller('payment-methods')
export class PaymentController {
  constructor(private readonly paymentMethodService: PaymentService) {}

  @Post('setup-intent')
  async createSetupIntent(@Body() dto: CreateSetupIntentDto, @Req() req: any) {
    const customerId = req.user.sub;
    return this.paymentMethodService.createSetupIntent(
      customerId,
      dto.paymentMethodType,
    );
  }
}
