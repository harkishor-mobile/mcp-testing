import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ValidationErrorItemDto } from '../dto/api-response.dto';

interface ErrorEnvelope {
  success: false;
  status: number;
  message: string;
  errors?: ValidationErrorItemDto[];
  timestamp: string;
}

/**
 * Normalizes all HTTP and unhandled exceptions into the unified ADR-17 error shape:
 *   { success: false, status, message, errors?, timestamp }
 *
 * Internal requestId, path, and stack traces stay strictly in server logs.
 */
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
    let message = 'An unexpected error occurred.';
    let errors: ValidationErrorItemDto[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();

      if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
        message =
          typeof body === 'object' &&
          body !== null &&
          typeof (body as Record<string, unknown>).message === 'string' &&
          !(body as Record<string, string>).message.includes('request entity too large')
            ? (body as Record<string, string>).message
            : 'Request payload exceeds the maximum allowed size.';
      } else if (
        statusCode === HttpStatus.BAD_REQUEST &&
        this.isInvalidJsonError(exception.cause ?? exception)
      ) {
        message = 'Malformed JSON request body.';
      } else if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        if (Array.isArray(record.errors)) {
          errors = this.normalizeErrors(record.errors);
        }
        if (typeof record.message === 'string') {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          if (!errors) {
            errors = record.message.map((item) => ({
              field: 'body',
              message: String(item),
            }));
          }
          message = 'Validation failed.';
        } else {
          message = this.reasonPhrase(statusCode);
        }

        if (
          statusCode === HttpStatus.BAD_REQUEST &&
          /in JSON at position|Unexpected token|Unexpected end of JSON/i.test(message)
        ) {
          message = 'Malformed JSON request body.';
        }
      }
    } else if (this.isPayloadTooLargeError(exception)) {
      statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
      message = 'Request body exceeds the maximum allowed size of 1 MB.';
    } else if (this.isInvalidJsonError(exception)) {
      statusCode = HttpStatus.BAD_REQUEST;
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
      success: false,
      status: statusCode,
      message,
      ...(errors && errors.length > 0 ? { errors } : {}),
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(payload);
  }

  private normalizeErrors(raw: unknown[]): ValidationErrorItemDto[] {
    const out: ValidationErrorItemDto[] = [];
    for (const item of raw) {
      if (typeof item === 'object' && item !== null) {
        const rec = item as Record<string, unknown>;
        if (typeof rec.field === 'string' && typeof rec.message === 'string') {
          out.push({ field: rec.field, message: rec.message });
        }
      }
    }
    return out;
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
    return (
      record.type === 'entity.parse.failed' ||
      (exception instanceof SyntaxError && record.status === 400)
    );
  }

  private reasonPhrase(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'Invalid request.';
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized.';
      case HttpStatus.FORBIDDEN:
        return 'Forbidden.';
      case HttpStatus.NOT_FOUND:
        return 'Resource not found.';
      case HttpStatus.CONFLICT:
        return 'Conflict.';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'Unprocessable entity.';
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return 'Request body exceeds the maximum allowed size of 1 MB.';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too many requests.';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Service unavailable.';
      default:
        return 'An unexpected error occurred.';
    }
  }
}
