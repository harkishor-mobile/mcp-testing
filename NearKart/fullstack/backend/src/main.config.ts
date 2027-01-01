import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import {
  ApiErrorResponseDto,
  ApiSuccessEnvelopeDto,
  ApiValidationErrorResponseDto,
  ValidationErrorItemDto,
} from './common/dto/api-response.dto';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import type { ValidatedEnv } from './config/env.validation';
import {
  SWAGGER_GLOBAL_SEARCH_CSS,
  SWAGGER_GLOBAL_SEARCH_JS,
} from './swagger/swagger-search.assets';

export type RawBodyRequest = Request & { rawBody?: Buffer };

function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): ValidationErrorItemDto[] {
  const out: ValidationErrorItemDto[] = [];
  for (const error of errors) {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;
    if (error.constraints) {
      const messages = Object.values(error.constraints);
      for (const message of messages) {
        out.push({ field, message });
      }
    }
    if (error.children && error.children.length > 0) {
      out.push(...flattenValidationErrors(error.children, field));
    }
  }
  return out;
}

export function configureApp(app: NestExpressApplication): {
  port: number;
  apiPrefix: string;
} {
  const configService = app.get<ConfigService<ValidatedEnv, true>>(ConfigService);
  const port = configService.get('PORT', { infer: true });
  const apiPrefix = configService.get('API_PREFIX', { infer: true });
  const allowedOrigins = configService.get('ALLOWED_ORIGINS_LIST', { infer: true });

  // The web app signs in and refreshes through its own server (ADR-18 W1). Rate limits are per client
  // IP, so the forwarded address has to be read, but only from proxies that are known to be there.
  const trustProxyHops = configService.get('TRUST_PROXY_HOPS', { infer: true });
  if (trustProxyHops > 0) {
    app.set('trust proxy', trustProxyHops);
  }

  // Security headers
  app.use(helmet());

  // Deterministic 1 MB JSON parser with raw body capture for Stripe webhooks (NK-7)
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: RawBodyRequest, _res: Response, buf: Buffer) => {
        req.rawBody = Buffer.from(buf);
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Strict CORS driven consistently by ALLOWED_ORIGINS (no cookies / credentials=false, ADR-18)
  app.enableCors({
    origin: allowedOrigins,
    credentials: false,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
  });

  // Global versioned REST prefix from validated config
  app.setGlobalPrefix(apiPrefix);

  // Strict DTO validation emitting ADR-17 field-level errors
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (validationErrors: ValidationError[]) => {
        const errors = flattenValidationErrors(validationErrors);
        return new BadRequestException({
          message: 'Validation failed.',
          errors,
        });
      },
    }),
  );

  // Normalized ADR-17 JSON error responses (specific Prisma filter registered after catch-all for LIFO order)
  app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter());

  // Swagger OpenAPI documentation at /api/docs (Bearer auth only — ADR-18)
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/api/docs/swagger-global-search.js', (_req: Request, res: Response) => {
    res.type('application/javascript; charset=utf-8').send(SWAGGER_GLOBAL_SEARCH_JS);
  });
  httpAdapter.get('/api/docs/swagger-global-search.css', (_req: Request, res: Response) => {
    res.type('text/css; charset=utf-8').send(SWAGGER_GLOBAL_SEARCH_CSS);
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('NearKart API')
    .setDescription(
      'NearKart — Discover, Compare & Book Local Beauty and Wellness Services (Greater Austin, TX). All JSON responses follow the unified ADR-17 envelope; authentication uses Authorization: Bearer JWT exclusively (ADR-18). Standard list pagination returns data: { items, page, limit, total, totalPages }.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Short-lived access JWT returned in JSON by login/register/refresh',
      },
      'bearerAuth',
    )
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig, {
    extraModels: [
      ApiSuccessEnvelopeDto,
      ApiErrorResponseDto,
      ApiValidationErrorResponseDto,
      ValidationErrorItemDto,
    ],
  });
  SwaggerModule.setup('api/docs', app, swaggerDocument, {
    customJs: '/api/docs/swagger-global-search.js',
    customCssUrl: '/api/docs/swagger-global-search.css',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'list',
    },
  });

  // Graceful shutdown hooks for Render redeploys (ADR-14)
  app.enableShutdownHooks();

  return { port, apiPrefix };
}
