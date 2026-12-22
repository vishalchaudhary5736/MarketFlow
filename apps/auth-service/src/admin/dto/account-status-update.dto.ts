import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { UserStatus } from '../../../../../generated/prisma/enums';

export enum ROLE {
  CUSTOMER = 'CUSTOMER',
  VENDOR = 'VENDOR',
}

export class DeactivateAccountDto {
  @IsUUID()
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsNotEmpty()
  @IsEnum(UserStatus)
  status: UserStatus;
}
