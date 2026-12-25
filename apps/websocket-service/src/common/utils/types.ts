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
