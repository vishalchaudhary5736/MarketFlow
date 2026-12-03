import {
  HttpException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';

export function handleRpcError(error: any, logger: any) {
  const rpcError = error?.error ?? error;

  if (error instanceof HttpException) {
    throw error;
  }

  if (rpcError?.statusCode) {
    throw new HttpException(
      {
        success: false,
        code: rpcError.code,
        message: rpcError.message,
      },
      rpcError.statusCode,
    );
  }

  // Handle Kafka timeout
  if (error?.name === 'TimeoutError' || rpcError?.name === 'TimeoutError') {
    logger.error('Microservice request timed out');

    throw new ServiceUnavailableException({
      success: false,
      message: 'Service is temporarily unavailable',
    });
  }

  // Handle unexpected errors
  logger.error('Microservice communication failed', error?.stack || error);

  throw new InternalServerErrorException({
    success: false,
    message: 'Something went wrong',
  });
}
