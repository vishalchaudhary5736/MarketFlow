import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { VERIFICATION_OTP_TYPES } from '../../common/constants';
import { OTP_TYPE } from '../../common/enum';

export class VerifyOtpDto {
  @IsIn(VERIFICATION_OTP_TYPES, {
    message: `otpType must be one of: ${VERIFICATION_OTP_TYPES.join(', ')}`,
  })
  otpType: OTP_TYPE;

  @IsEmail()
  @MaxLength(255)
  email: string;

  // Exactly six digits, matching SharedService.generateOtp. Leading zeros are
  // significant, so this is a string with a pattern rather than a number.
  @IsString()
  @Matches(/^\d{4}$/, { message: 'otp must be exactly 4 digits' })
  otp: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  userAgent: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  platform: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  language: string | null;
}
