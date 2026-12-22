import { Controller, Get, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGaurd } from '../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../shared/jwtGuard/roles.guard';
import { Roles } from '../shared/jwtGuard/dto/roles.decorator';
import { type extendRequest, UserRole } from '../../common/utils/types';
import { AdminService } from './admin.service';
import { customerListDto } from './dto/customer-list.dto';
import { DeactivateAccountDto } from './dto/deactivate-account.dto';

@UseGuards(AuthGaurd, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/dashboard')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('customers')
  async customers(@Req() req: extendRequest, @Query() dto: customerListDto) {
    return this.adminService.customers(req.user.sub, dto);
  }

  @Patch('update-account-status')
  async deactivateAccount(@Query() dto: DeactivateAccountDto) {
    return this.adminService.updateCustomerAccountStatus(dto);
  }
}
