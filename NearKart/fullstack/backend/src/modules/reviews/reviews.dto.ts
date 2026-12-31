import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export type ReviewSortOption = 'newest' | 'highest' | 'lowest';

export class CreateReviewDto {
  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ example: 'Warm staff and spotless studio!', maxLength: 1000 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class ListReviewsQueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 50, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @ApiPropertyOptional({ enum: ['newest', 'highest', 'lowest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'highest', 'lowest'])
  sort?: ReviewSortOption = 'newest';
}

export class PublicReviewAuthorDto {
  firstName!: string;
  lastInitial!: string;
}

export class PublicReviewDto {
  id!: string;
  rating!: number;
  comment!: string | null;
  createdAt!: Date;
  author!: PublicReviewAuthorDto;
}
