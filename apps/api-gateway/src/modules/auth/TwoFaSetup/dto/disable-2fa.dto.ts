import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class DisableTwoFa {
  @IsString()
  @IsNotEmpty()
  password: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be exactly 6 digits' })
  code: string;
}
