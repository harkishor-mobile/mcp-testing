import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import type { ValidatedEnv } from './config/env.validation';

export type RawBodyRequest = Request & { rawBody?: Buffer };

export function configureApp(app: NestExpressApplication): {
  port: number;
  apiPrefix: string;
} {
  const configService = app.get<ConfigService<ValidatedEnv, true>>(ConfigService);
  const port = configService.get('PORT', { infer: true });
  const apiPrefix = configService.get('API_PREFIX', { infer: true });
  const allowedOrigins = configService.get('ALLOWED_ORIGINS_LIST', { infer: true });

  // Security headers
  app.use(helmet());

  // Cookie parsing for HttpOnly auth cookies (ADR-06 / ADR-07)
  app.use(cookieParser());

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

  // Strict CORS driven consistently by ALLOWED_ORIGINS
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
  });

  // Global versioned REST prefix from validated config
  app.setGlobalPrefix(apiPrefix);

  // Strict DTO validation & transformation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Normalized JSON error responses (specific Prisma filter registered after catch-all for LIFO order)
  app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter());

  // Swagger OpenAPI documentation at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('NearKart API')
    .setDescription(
      'NearKart — Discover, Compare & Book Local Beauty and Wellness Services (Greater Austin, TX)',
    )
    .setVersion('0.1.0')
    .addCookieAuth('nk_access', {
      type: 'apiKey',
      in: 'cookie',
      name: 'nk_access',
      description: 'HttpOnly short-lived access JWT cookie (primary)',
    })
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Optional dev/Swagger Bearer JWT fallback when cookies are absent',
      },
      'bearerAuth',
    )
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  // Graceful shutdown hooks for Render redeploys (ADR-14)
  app.enableShutdownHooks();

  return { port, apiPrefix };
}
