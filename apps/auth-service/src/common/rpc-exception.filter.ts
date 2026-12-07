import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

@Catch()
export class RpcExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(RpcExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToRpc().getContext();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const errorResponse = exception.getResponse();

      throw new RpcException({
        statusCode,
        response: errorResponse,
      });
    }

    this.logger.error('Unexpected microservice error', exception);

    throw new RpcException({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      response: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  }
}
