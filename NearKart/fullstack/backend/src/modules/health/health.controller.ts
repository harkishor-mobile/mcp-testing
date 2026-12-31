import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { ValidatedEnv } from '../../config/env.validation';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';

  @ApiProperty({ example: 'nearkart-backend' })
  service!: string;

  @ApiProperty({ example: 'development' })
  environment!: string;

  @ApiProperty({ enum: ['test', 'live'], example: 'test' })
  stripeMode!: 'test' | 'live';

  @ApiProperty({ example: '2026-12-31T18:00:00.000Z' })
  timestamp!: string;
}

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {}

  @Get()
  @ApiOperation({ summary: 'Service liveness check (rate-limit exempt)' })
  @ApiOkResponse({ type: HealthResponseDto })
  getHealth(): HealthResponseDto {
    const stripeLiveMode = this.configService.get('STRIPE_LIVE_MODE', { infer: true });

    return {
      status: 'ok',
      service: 'nearkart-backend',
      environment: this.configService.get('NODE_ENV', { infer: true }),
      stripeMode: stripeLiveMode ? 'live' : 'test',
      timestamp: new Date().toISOString(),
    };
  }
}
