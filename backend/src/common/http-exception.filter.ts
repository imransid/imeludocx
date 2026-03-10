import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : exception instanceof Error
          ? exception.message
          : String(exception);

    let body: { message: string; statusCode: number };
    if (typeof message === 'string') {
      body = { message, statusCode: status };
    } else if (typeof message === 'object' && message !== null && 'message' in message) {
      const m = (message as { message?: string | string[] }).message;
      body = {
        message: Array.isArray(m) ? m.join(', ') : (m || 'Internal server error'),
        statusCode: status,
      };
    } else {
      body = { message: 'Internal server error', statusCode: status };
    }

    this.logger.error(
      status === HttpStatus.INTERNAL_SERVER_ERROR
        ? (exception instanceof Error ? exception.stack : message)
        : message,
    );

    response.status(status).json(body);
  }
}
