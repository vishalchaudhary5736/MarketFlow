import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';

export enum OTP_TYPE {
  MOBILE = 'MOBILE',
  EMAIL = 'EMAIL',
}

export enum OTP_PURPOSE_VALUE {
  VERIFICATION = 'VERIFICATION',
}

export class SendOtpDto {
  @IsEnum(OTP_TYPE, { message: 'Otp type must be verification.' })
  @IsNotEmpty()
  otpType: OTP_TYPE;

  @IsEnum(OTP_TYPE, { message: 'Otp type must be either MOBILE or EMAIL.' })
  @IsNotEmpty()
  purpose: OTP_PURPOSE_VALUE;

  @IsUUID()
  @IsNotEmpty()
  userId: string;
}
