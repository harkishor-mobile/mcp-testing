import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { map, type Observable } from 'rxjs';
import { RESPONSE_MESSAGE_KEY } from '../decorators/response-message.decorator';

export interface UnifiedSuccessResponse<T> {
  success: true;
  message: string;
  status: number;
  data: T;
  timestamp: string;
}

/**
 * Wraps every JSON success response in the unified ADR-17 envelope:
 *   { success: true, message, status, data, timestamp }
 *
 * HTTP 204 No Content must remain empty and is never wrapped.
 */
@Injectable()
export class ResponseEnvelopeInterceptor
  implements NestInterceptor<unknown, UnifiedSuccessResponse<unknown> | undefined>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<UnifiedSuccessResponse<unknown> | undefined> {
    const response = context.switchToHttp().getResponse<Response>();
    const customMessage = this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    return next.handle().pipe(
      map((payload: unknown) => {
        const statusCode = response.statusCode || HttpStatus.OK;

        // HTTP 204 No Content must have an empty response body.
        if (statusCode === HttpStatus.NO_CONTENT) {
          return undefined;
        }

        return {
          success: true,
          message: customMessage ?? this.defaultMessage(statusCode),
          status: statusCode,
          data: payload === undefined ? {} : payload,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }

  private defaultMessage(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.CREATED:
        return 'Resource created successfully.';
      case HttpStatus.ACCEPTED:
        return 'Request accepted for processing.';
      default:
        return 'Request successful.';
    }
  }
}
