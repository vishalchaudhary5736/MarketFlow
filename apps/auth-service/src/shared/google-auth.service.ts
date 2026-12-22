import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class GoogleAuthService {
  private readonly googleClient: OAuth2Client;
  private readonly clientId: string;

  constructor(private readonly configService: ConfigService) {
    this.clientId = this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID');
    this.googleClient = new OAuth2Client(this.clientId);
  }
  async verifyGoogleToken(idToken: string) {
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: this.clientId,
      });

      const payload = ticket.getPayload();
      if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        !payload.email_verified
      ) {
        throw new UnauthorizedException('Invalid Google account.');
      }
      return {
        googleId: payload.sub ?? null,
        email: payload?.email ?? null,
        isEmailVerified: payload?.email_verified ?? null,
        avatarUrl: payload?.picture ?? null,
        firstName: payload?.given_name ?? null,
        lastname: payload?.family_name,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired Google credential.');
    }
  }
}
