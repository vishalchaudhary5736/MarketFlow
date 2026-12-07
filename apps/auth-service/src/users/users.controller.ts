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
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';
import type { extendRequest, PublicUser } from '../shared/shared.types';
import { SkipUser } from './dto/skip-user.dto';
import { PresignedUrlDto } from '../shared/dto/presignedUrl.dto';
import { UpdateProfile } from './dto/updateProfile.dto';
import { MessagePattern, Payload } from '@nestjs/microservices';

@Controller()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(@Body() dto: CreateUserDto): Promise<PublicUser> {
    return this.usersService.create(dto);
  }

  @Get()
  findAll(): Promise<PublicUser[]> {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PublicUser> {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<PublicUser> {
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  softDelete(@Param('id', ParseUUIDPipe) id: string): Promise<PublicUser> {
    return this.usersService.softDelete(id);
  }

  @Post('skip-profile')
  skipProfile(@Req() req: extendRequest, @Body() dto: SkipUser) {
    return this.usersService.skipProfile(req.user.sub, dto.skip);
  }

  @MessagePattern('users.generate-presigned-url')
  createPresingedUrl(@Payload() dto: PresignedUrlDto & { userId: string }) {
    return this.usersService.generatePresignedUrl(dto);
  }

  @MessagePattern('users.update-profile')
  updateProfile(@Payload() dto: UpdateProfile & { userId: string }) {
    return this.usersService.updateProfile(dto);
  }
}
