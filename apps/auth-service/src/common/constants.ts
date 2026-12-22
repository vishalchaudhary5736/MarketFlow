import { JwtSignOptions } from '@nestjs/jwt';
import { OTP_TYPE } from './enum';

export const VERIFICATION_OTP_TYPES = [
  OTP_TYPE.EMAIL_VERIFICATION,
  OTP_TYPE.MOBILE_VERIFICATION,
  OTP_TYPE.PASSWORD_RESET,
] as const;

export const NAVIGATION_SCREENS = {
  OTP_SCREEN_FOR_VERIFY_EMAIL: 'OTP_SCREEN',
  RECOVERY_CODE: 'RECOVERY_CODE',
  LOGIN_SCREEN: 'LOGIN_SCREEN',
  PASSWORD_RESET: 'PASSWORD_RESET',
  DASHBOARD: 'DASHBOARD',
  TWO_FA_SETUP: 'TWO_FA_SETUP',
  TWO_FA_VERIFICATION: 'TWO_FA_VERIFICATION',
};

export const REDIS_KEYS = {
  AUTH_SESSION: 'auth:sessions:',
};

export const ENVIRONMENT_VARIABLE = {
  JWT_ACCESS_TTL: (process.env.JWT_ACCESS_TTL ||
    '15m') as JwtSignOptions['expiresIn'],
  JWT_REFRESH_TTL: process.env.JWT_REFRESH_TTL || '7d',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || 'abcdefghijklmnopqrstuvwxyza',
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || 'abcdefghijklmnopqrstuvwxyza',
};
