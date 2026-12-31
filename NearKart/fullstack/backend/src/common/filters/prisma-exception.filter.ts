import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

interface PrismaErrorEnvelope {
  success: false;
  status: number;
  message: string;
  timestamp: string;
}

/**
 * Maps Prisma database errors into the unified ADR-17 error shape without leaking
 * SQL or schema internals.
 */
@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    const requestId =
      request.requestId ??
      (typeof request.headers['x-request-id'] === 'string'
        ? request.headers['x-request-id']
        : 'unknown');

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'A database error occurred.';

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          statusCode = HttpStatus.CONFLICT;
          message = 'A record with the provided unique value already exists.';
          break;
        case 'P2025':
          statusCode = HttpStatus.NOT_FOUND;
          message = 'The requested record was not found.';
          break;
        case 'P2003':
          statusCode = HttpStatus.CONFLICT;
          message = 'Operation violates a relational integrity constraint.';
          break;
        default:
          this.logger.error(
            JSON.stringify({
              event: 'prisma_known_error',
              code: exception.code,
              requestId,
              method: request.method,
              path: request.originalUrl,
            }),
          );
          break;
      }
    } else {
      statusCode = HttpStatus.BAD_REQUEST;
      message = 'Invalid database query parameters.';
      this.logger.warn(
        JSON.stringify({
          event: 'prisma_validation_error',
          requestId,
          method: request.method,
          path: request.originalUrl,
        }),
      );
    }

    const payload: PrismaErrorEnvelope = {
      success: false,
      status: statusCode,
      message,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(payload);
  }
}
