import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaymentClientService } from './payment-client.service';
import type { extendRequest } from '../../common/utils/types';
import { AuthGaurd } from '../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../shared/jwtGuard/roles.guard';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentClient: PaymentClientService) {}

  @Post('setup-intent')
  createPresingedUrl(
    @Req() req: extendRequest,
    @Body() dto: { paymentMethodType: string },
  ) {
    return this.paymentClient.setupIntent(dto, req.user.sub);
  }

  @Post('add-payment-method')
  paymentMethod(
    @Req() req: extendRequest,
    @Body() dto: { paymentMethodId: string; setupIntentId: string },
  ) {
    return this.paymentClient.paymentMethod(dto, req.user.sub);
  }

  @Get('payment-method-list')
  paymentMethodList(
    @Req() req: extendRequest,
    @Query() dto: { paymentMethodType: string },
  ) {
    return this.paymentClient.paymentMethodList(dto, req.user.sub);
  }

  @Post('remove-payment-method')
  removePaymentMethod(@Req() req: extendRequest, @Body() dto: { id: string }) {
    return this.paymentClient.removePaymentMethod(dto, req.user.sub);
  }

  @Patch('set-default-payment')
  setDefaultPaymentMethod(
    @Req() req: extendRequest,
    @Body() dto: { id: string },
  ) {
    return this.paymentClient.setDefaultPaymentMethod(dto, req.user.sub);
  }
}
