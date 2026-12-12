import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGaurd } from '../../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../../shared/jwtGuard/roles.guard';
import { UserClientService } from './user-client.service';
import type { extendRequest } from '../../../types';
import { PresignedUrlDto } from '../../../common/dto/presignedUrl.dto';
import { UpdateProfile } from '../../../common/dto/updateProfile.dto';
import { AddAddressDto } from '../../../common/dto/add-address.dto';
import { UpdateAddressDto } from '../../../common/dto/update-address.dto';
import { ChangeEmailDto } from '../../../common/dto/change-email.dto';
import { VerifyChangesDto } from '../../../common/dto/verify-changes.dto';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly userClient: UserClientService) {}

  //   @Post()
  //   create(@Body() dto: CreateUserDto): Promise<PublicUser> {
  //     return this.usersService.create(dto);
  //   }

  //   @Get(':id')
  //   findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PublicUser> {
  //     return this.usersService.findOne(id);
  //   }

  //   @Patch(':id')
  //   update(
  //     @Param('id', ParseUUIDPipe) id: string,
  //     @Body() dto: UpdateUserDto,
  //   ): Promise<PublicUser> {
  //     return this.usersService.update(id, dto);
  //   }

  //   @Delete(':id')
  //   softDelete(@Param('id', ParseUUIDPipe) id: string): Promise<PublicUser> {
  //     return this.usersService.softDelete(id);
  //   }

  //   @Post('skip-profile')
  //   skipProfile(@Req() req: extendRequest, @Body() dto: SkipUser) {
  //     return this.usersService.skipProfile(req.user.sub, dto.skip);
  //   }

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

  @Get('email-change/status')
  emailChangeStatus(@Req() req: extendRequest) {
    return this.userClient.emailChangeStatus(req.user.sub);
  }

  @Patch('email-change')
  emailChange(@Req() req: extendRequest, @Body() dto: ChangeEmailDto) {
    return this.userClient.emailChange(req.user.sub, req.user.email, dto);
  }

  @Patch('verify-changes')
  verifyChanges(@Req() req: extendRequest, @Body() dto: VerifyChangesDto) {
    return this.userClient.verifyChanges(req.user.sub, req.user.email, dto);
  }
}
