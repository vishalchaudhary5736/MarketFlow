import { UserRole } from '../../../../generated/prisma/enums';
import { TokenPurpose } from './enum';

export interface TempJwtPayload {
  sub: string;
  role: UserRole;
  purpose: TokenPurpose;
  jti?: string;
}
