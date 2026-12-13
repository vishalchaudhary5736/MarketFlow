import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class ChangeMobileDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{0,2}$/, {
    message: 'Invalid country code',
  })
  countryCode: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4,14}$/, {
    message: 'Invalid mobile number',
  })
  mobileNumber: string;

  @IsString()
  @IsNotEmpty()
  @IsUUID()
  userId: string;
}
