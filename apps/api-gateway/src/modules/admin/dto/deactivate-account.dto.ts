import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { UserStatus } from '../../../../../../generated/prisma/enums';

export class DeactivateAccountDto {
  @IsUUID()
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsNotEmpty()
  @IsEnum(UserStatus)
  status: UserStatus;
}
