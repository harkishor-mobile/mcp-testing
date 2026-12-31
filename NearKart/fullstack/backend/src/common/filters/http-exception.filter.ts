import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorEnvelope {
  statusCode: number;
  error: string;
  message: string | string[];
  requestId: string;
  timestamp: string;
  path: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    const requestId =
      request.requestId ??
      (typeof request.headers['x-request-id'] === 'string'
        ? request.headers['x-request-id']
        : 'unknown');

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorName = 'Internal Server Error';
    let message: string | string[] = 'An unexpected error occurred.';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();

      if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
        errorName = 'Payload Too Large';
        message = 'Request body exceeds the maximum allowed size of 1 MB.';
      } else if (
        statusCode === HttpStatus.BAD_REQUEST &&
        this.isInvalidJsonError(exception.cause ?? exception)
      ) {
        errorName = 'Bad Request';
        message = 'Malformed JSON request body.';
      } else if (typeof body === 'string') {
        message = body;
        errorName = exception.name === 'HttpException' ? this.reasonPhrase(statusCode) : exception.name;
      } else if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        if (typeof record.message === 'string' || Array.isArray(record.message)) {
          message = record.message as string | string[];
        }
        if (typeof record.error === 'string') {
          errorName = record.error;
        } else {
          errorName = exception.name === 'HttpException' ? this.reasonPhrase(statusCode) : exception.name;
        }
        if (
          statusCode === HttpStatus.BAD_REQUEST &&
          typeof message === 'string' &&
          /in JSON at position|Unexpected token|Unexpected end of JSON/i.test(message)
        ) {
          message = 'Malformed JSON request body.';
        }
      }
    } else if (this.isPayloadTooLargeError(exception)) {
      statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
      errorName = 'Payload Too Large';
      message = 'Request body exceeds the maximum allowed size of 1 MB.';
    } else if (this.isInvalidJsonError(exception)) {
      statusCode = HttpStatus.BAD_REQUEST;
      errorName = 'Bad Request';
      message = 'Malformed JSON request body.';
    } else {
      const detail =
        exception instanceof Error
          ? `${exception.name}: ${exception.message}\n${exception.stack ?? ''}`
          : String(exception);
      this.logger.error(
        JSON.stringify({
          event: 'unhandled_exception',
          requestId,
          method: request.method,
          path: request.originalUrl,
          detail,
        }),
      );
    }

    const payload: ErrorEnvelope = {
      statusCode,
      error: errorName,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
    };

    response.status(statusCode).json(payload);
  }

  private isPayloadTooLargeError(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }
    const record = exception as Record<string, unknown>;
    return record.type === 'entity.too.large' || record.status === 413;
  }

  private isInvalidJsonError(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }
    const record = exception as Record<string, unknown>;
    return record.type === 'entity.parse.failed' || (exception instanceof SyntaxError && record.status === 400);
  }

  private reasonPhrase(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'Bad Request';
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized';
      case HttpStatus.FORBIDDEN:
        return 'Forbidden';
      case HttpStatus.NOT_FOUND:
        return 'Not Found';
      case HttpStatus.CONFLICT:
        return 'Conflict';
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return 'Payload Too Large';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too Many Requests';
      default:
        return 'Error';
    }
  }
}
