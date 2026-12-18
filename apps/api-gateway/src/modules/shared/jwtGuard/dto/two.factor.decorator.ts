import { SetMetadata } from '@nestjs/common';
import { TokenType } from '../../../../common/utils/types';

export const TOKEN_TYPE_KEY = 'tokenType';

/** Marks a route as accepting ONLY a temporary 2FA token of this type. */
export const TwoFactorStep = (...type: TokenType[]) =>
  SetMetadata(TOKEN_TYPE_KEY, type);
