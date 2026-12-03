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
}
