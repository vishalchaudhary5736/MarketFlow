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
import type { extendRequest } from '../../common/utils/types';
import { AuthGaurd } from '../shared/jwtGuard/auth.gaurd';
import { RolesGuard } from '../shared/jwtGuard/roles.guard';
import { CatalogClientService } from './catalog-client.service';

@UseGuards(AuthGaurd, RolesGuard)
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogClient: CatalogClientService) {}
}
