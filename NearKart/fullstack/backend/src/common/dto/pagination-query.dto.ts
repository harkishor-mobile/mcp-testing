import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { PaginatedData } from './api-response.dto';

export type SortOrder = 'asc' | 'desc';

export const MAX_PAGE_LIMIT = 100;
export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 20;

export const trimQueryString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const trimAndLowerQueryString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: DEFAULT_PAGE, minimum: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_PAGE;

  @ApiPropertyOptional({
    default: DEFAULT_PAGE_LIMIT,
    minimum: 1,
    maximum: MAX_PAGE_LIMIT,
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  limit?: number = DEFAULT_PAGE_LIMIT;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Case-insensitive partial search query (trimmed).',
  })
  @IsOptional()
  @Transform(trimQueryString)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    default: 'desc',
    description: 'Sort direction (allowlisted: asc or desc).',
  })
  @IsOptional()
  @Transform(trimAndLowerQueryString)
  @IsIn(['asc', 'desc'])
  sortOrder?: SortOrder;
}

export function buildPaginatedData<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedData<T> {
  return {
    items,
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}
