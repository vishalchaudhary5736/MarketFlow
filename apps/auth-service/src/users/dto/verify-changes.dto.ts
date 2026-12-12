import {
  IsEmail,
  IsEnum,
  IsMobilePhone,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export enum OTP_TYPE {
  MOBILE = 'MOBILE',
  EMAIL = 'EMAIL',
}
export class VerifyChangesDto {
  @IsString()
  @IsNotEmpty()
  @Length(6)
  otp: string;

  @IsEnum(OTP_TYPE, { message: 'OTP type must be either MOBILE or EMAIL' })
  @IsNotEmpty()
  otpType: OTP_TYPE;

  @IsEmail()
  @IsNotEmpty()
  @IsOptional()
  email: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  countryCode: string;

  @IsMobilePhone()
  @IsNotEmpty()
  @IsOptional()
  mobileNumber: string;

  @IsUUID()
  @IsNotEmpty()
  userId: string;
}
