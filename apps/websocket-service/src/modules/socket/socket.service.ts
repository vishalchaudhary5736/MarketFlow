import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { JwtPayload, UserRole } from '../../common/utils/types';
import { PrismaService } from '../shared/prisma/prisma.service';

@Injectable()
export class SocketService {
  private readonly logger = new Logger(SocketService.name);
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    this.logger.log(`Client connected: ${client.id}`);
    const user = client.data.user as JwtPayload;
    await client.join(`user:${user.sub}`);
    await this.prisma.user.update({
      where: { id: user.sub },
      data: { isOnline: true, lastOnline: new Date() },
    });
    this.logger.log(`Connected: ${user.email} | Socket: ${client.id}`);
  }

  async handleDisconnect(client: Socket, server: Server): Promise<void> {
    this.logger.log(`Client disconnected: ${client.id}`);
    const user = client.data.user as JwtPayload;
    if (!user.sub) return;
    const sockets = await server.in(`user:${user.sub}`).fetchSockets();
    if (sockets.length === 0) {
      await this.prisma.user.update({
        where: { id: user.sub },
        data: { lastOnline: new Date(), isOnline: false },
      });
    }
    this.logger.log(`Disconnected: ${user?.email} | Socket: ${client.id}`);
  }

  async authenticate(client: Socket) {
    const token = client.handshake.auth?.token;
    if (!token || typeof token !== 'string') {
      throw new Error('Access Token is required');
    }

    const payload = await this.jwtService.verifyAsync<JwtPayload>(token);

    if (!payload?.sub || !payload.sessionId) {
      throw new Error('Invalid token payload');
    }

    if (payload.role === UserRole.CUSTOMER) {
    }

    client.data.user = payload;
  }
}
