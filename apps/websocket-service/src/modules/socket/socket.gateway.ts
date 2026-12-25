import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SocketService } from './socket.service';

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
  },
})
export class SocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(SocketGateway.name);
  constructor(private readonly socketService: SocketService) {}

  @WebSocketServer()
  server: Server;

  afterInit(server: Server) {
    server.use(async (client, next) => {
      try {
        await this.socketService.authenticate(client);
        next();
      } catch (error) {
        next(new Error('Unauthorized'));
      }
    });
    this.logger.log('Websocket server initialized');
  }

  async handleConnection(client: Socket) {
    await this.socketService.handleConnection(client);
  }
  async handleDisconnect(client: Socket) {
    await this.socketService.handleDisconnect(client, this.server);
  }
}
