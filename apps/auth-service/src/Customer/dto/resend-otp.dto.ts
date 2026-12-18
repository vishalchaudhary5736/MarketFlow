import { IsEmail, IsIn, MaxLength } from 'class-validator';
import { VERIFICATION_OTP_TYPES } from '../../common/constants';
import { OTP_TYPE } from '../../common/enum';

export class ResendOtpDto {
  @IsIn(VERIFICATION_OTP_TYPES, {
    message: `otpType must be one of: ${VERIFICATION_OTP_TYPES.join(', ')}`,
  })
  otpType: OTP_TYPE;

  @IsEmail()
  @MaxLength(255)
  email: string;
}
