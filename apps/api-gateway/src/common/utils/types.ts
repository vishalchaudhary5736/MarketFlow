import type { Request } from 'express';
import { TokenPurpose } from './enum';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  SELLER = 'SELLER',
  ADMIN = 'ADMIN',
  SUB_ADMIN = 'SUB_ADMIN',
}

export type JwtPayload = {
  sub: string;
  email: string;
  role: UserRole;
  sessionId: string;
};

/** What the refresh token carries: enough to find and check its session. */
export interface RefreshTokenPayload {
  sub: string;
  sessionId: string;
  jti: string;
}

export type TokenType = 'access' | '2fa_setup' | '2fa_verify';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// export interface AuthResult extends AuthTokens {
//   user: PublicUser;
// }

export type adminPRequest = Request & { user: JwtPayload };

export type extendRequest = Request & { user: JwtPayload };

export type extendTwoFaRequest = Request & { user: TempJwtPayload };

// export type UserTableTypes = User;

export type ReturnedPresignedUrl = {
  fileId: string;
  key: string;
  uploadUrl: string;
};

export const Gender = {
  Male: 'Male',
  Female: 'Female',
} as const;

export type Gender = (typeof Gender)[keyof typeof Gender];

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  BLOCKED = 'BLOCKED',
  DELETED = 'DELETED',
}

export type ApiErrorCode = string;

export type ApiAction = string;

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message?: string;
  statusCode: number;
  data: T | null;
  meta?: Record<string, unknown> | null;
  timestamp: string;
  path: string;
  requestId: string;
}

export interface ApiFieldError {
  field: string;
  messages: string[];
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  action?: ApiAction;
  errors?: ApiFieldError[] | null;
  details?: Record<string, unknown> | null;
  timestamp: string;
  path: string;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface ApiPayload<T = unknown> {
  success?: true;
  message?: string;
  data?: T;
  meta?: Record<string, unknown> | null;
}

export interface TempJwtPayload {
  sub: string;
  role: UserRole;
  purpose: TokenPurpose;
  jti?: string;
}
