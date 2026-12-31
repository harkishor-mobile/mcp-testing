import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';

  @ApiProperty({ example: 'nearkart-backend' })
  service!: string;

  @ApiProperty({ example: 'development' })
  environment!: string;

  @ApiProperty({ enum: ['test', 'live'], example: 'test' })
  stripeMode!: 'test' | 'live';

  @ApiProperty({ enum: ['up', 'down', 'unconfigured'], example: 'up' })
  database!: 'up' | 'down' | 'unconfigured';

  @ApiProperty({ example: '2026-12-31T18:00:00.000Z' })
  timestamp!: string;
}

@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly prismaService: PrismaService,
  ) {}

  @Get()
  @ResponseMessage('Service is healthy.')
  @ApiOperation({ summary: 'Service liveness & database readiness check (rate-limit exempt)' })
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ description: 'Database connectivity check failed' })
  async getHealth(): Promise<HealthResponseDto> {
    const stripeLiveMode = this.configService.get('STRIPE_LIVE_MODE', { infer: true });
    const database = await this.prismaService.ping();

    if (database === 'down') {
      throw new ServiceUnavailableException('Database connectivity check failed.');
    }

    return {
      status: 'ok',
      service: 'nearkart-backend',
      environment: this.configService.get('NODE_ENV', { infer: true }),
      stripeMode: stripeLiveMode ? 'live' : 'test',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
