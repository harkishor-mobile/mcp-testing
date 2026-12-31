import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ValidationErrorItemDto {
  @ApiProperty({ example: 'email' })
  field!: string;

  @ApiProperty({ example: 'Please provide a valid email address.' })
  message!: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: false })
  success!: false;

  @ApiProperty({ example: 400 })
  status!: number;

  @ApiProperty({ example: 'Invalid request.' })
  message!: string;

  @ApiProperty({ example: '2026-12-31T10:00:00.000Z' })
  timestamp!: string;
}

export class ApiValidationErrorResponseDto extends ApiErrorResponseDto {
  @ApiProperty({ example: 'Validation failed.' })
  declare message: string;

  @ApiPropertyOptional({ type: [ValidationErrorItemDto] })
  errors!: ValidationErrorItemDto[];
}

export class ApiSuccessEnvelopeDto {
  @ApiProperty({ example: true })
  success!: true;

  @ApiProperty({ example: 'Request successful.' })
  message!: string;

  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty({ example: {} })
  data!: unknown;

  @ApiProperty({ example: '2026-12-31T10:00:00.000Z' })
  timestamp!: string;
}

export interface PaginatedData<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
