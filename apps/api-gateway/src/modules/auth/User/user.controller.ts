import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGaurd } from '../../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../../shared/jwtGuard/roles.guard';
import { UserClientService } from './user-client.service';
import type { extendRequest } from '../../../common/utils/types';
import { PresignedUrlDto } from '../../../common/dto/presignedUrl.dto';
import { UpdateProfile } from '../../../common/dto/updateProfile.dto';
import { AddAddressDto } from '../../../common/dto/add-address.dto';
import { UpdateAddressDto } from '../../../common/dto/update-address.dto';
import { ChangeEmailDto } from '../../../common/dto/change-email.dto';
import { VerifyChangesDto } from '../../../common/dto/verify-changes.dto';
import { ChangeMobileDto } from '../../../common/dto/change-mobile.dto';
import { SendOtpDto } from '../../../common/dto/send-otp.dto';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly userClient: UserClientService) {}

  @Get('me')
  findOne(@Req() req: extendRequest) {
    return this.userClient.me(req?.user.sub);
  }

  @Post('generate-presigned-url')
  createPresingedUrl(@Req() req: extendRequest, @Body() dto: PresignedUrlDto) {
    return this.userClient.generatePresignedUrl(dto, req.user.sub);
  }

  @Post('update-profile')
  updateProfile(@Req() req: extendRequest, @Body() dto: UpdateProfile) {
    return this.userClient.updateProfile(dto, req.user.sub);
  }

  @Post('add-address')
  addAddress(@Req() req: extendRequest, @Body() dto: AddAddressDto) {
    return this.userClient.addAddress(dto, req.user.sub);
  }

  @Get('addresses')
  Address(@Req() req: extendRequest) {
    return this.userClient.Address(req.user.sub);
  }

  @Patch('set-default-address/:id')
  setDefaultAddress(
    @Req() req: extendRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.userClient.setDefaultAddress(id, req.user.sub);
  }

  @Delete('remove-address/:id')
  removeAddress(
    @Req() req: extendRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.userClient.removeAddress(id, req.user.sub);
  }

  @Patch('update-address/:id')
  updateAddress(
    @Req() req: extendRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.userClient.updateAddress(id, dto, req.user.sub);
  }

  @Get('change-status')
  emailChangeStatus(
    @Req() req: extendRequest,
    @Query('changesType') changesType: 'EMAIL' | 'MOBILE' = 'EMAIL',
  ) {
    return this.userClient.emailChangeStatus(req.user.sub, changesType);
  }

  @Patch('email-change')
  emailChange(@Req() req: extendRequest, @Body() dto: ChangeEmailDto) {
    return this.userClient.emailChange(req.user.sub, req.user.email, dto);
  }

  @Patch('mobile-change')
  mobileChange(@Req() req: extendRequest, @Body() dto: ChangeMobileDto) {
    return this.userClient.mobileChange(req.user.sub, dto);
  }

  @Patch('verify-changes')
  verifyChanges(@Req() req: extendRequest, @Body() dto: VerifyChangesDto) {
    return this.userClient.verifyChanges(req.user.sub, req.user.email, dto);
  }

  @Post('send-otp')
  sendOtp(@Req() req: extendRequest, @Body() dto: SendOtpDto) {
    return this.userClient.sendOtp(req.user.sub, dto);
  }

  @Post('verify-otp')
  verifyOtp(
    @Req() req: extendRequest,
    @Body() dto: SendOtpDto & { otp: string },
  ) {
    return this.userClient.verifyOtp(req.user.sub, dto);
  }
}
