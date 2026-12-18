import { IsBoolean, IsOptional } from 'class-validator';
import { JwtPayload } from '../../shared/shared.types';

export class LogoutDto {
  @IsOptional()
  @IsBoolean()
  allDevices?: boolean;

  user: JwtPayload;
}
