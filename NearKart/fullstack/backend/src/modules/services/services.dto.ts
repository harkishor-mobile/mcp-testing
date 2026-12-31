import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export type OwnerServiceSortField =
  | 'displayOrder'
  | 'name'
  | 'price'
  | 'duration'
  | 'createdAt';

export class ListOwnerServicesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by category UUID.' })
  @IsOptional()
  @IsUUID('all')
  categoryId?: string;

  @ApiPropertyOptional({ description: 'Filter by active status (true or false).' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    enum: ['displayOrder', 'name', 'price', 'duration', 'createdAt'],
    default: 'displayOrder',
  })
  @IsOptional()
  @IsIn(['displayOrder', 'name', 'price', 'duration', 'createdAt'])
  sortBy?: OwnerServiceSortField = 'displayOrder';
}

export class CreateServiceDto {
  @ApiProperty({ example: 'Signature Blowout' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiProperty({ description: 'Active category UUID.' })
  @IsUUID('all')
  categoryId!: string;

  @ApiPropertyOptional({ maxLength: 1000, example: 'Shampoo, scalp massage, and sleek blowout.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({ example: 60, minimum: 15, maximum: 480 })
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes!: number;

  @ApiProperty({ example: 6500, minimum: 50, maximum: 1000000 })
  @IsInt()
  @Min(50)
  @Max(1_000_000)
  priceCents!: number;
}

export class UpdateServiceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('all')
  categoryId?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ minimum: 15, maximum: 480 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  durationMinutes?: number;

  @ApiPropertyOptional({ minimum: 50, maximum: 1000000 })
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(1_000_000)
  priceCents?: number;

  @ApiPropertyOptional({
    description:
      'Setting false on the last active service of an ACTIVE business automatically pauses the business.',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ReorderServicesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  serviceIds!: string[];
}

export class ServiceResponseDto {
  id!: string;
  businessId!: string;
  categoryId!: string;
  category!: { id: string; name: string; slug: string };
  name!: string;
  description!: string | null;
  durationMinutes!: number;
  priceCents!: number;
  currency!: string;
  imageUrl!: string | null;
  isActive!: boolean;
  displayOrder!: number;
  createdAt!: Date;
  updatedAt!: Date;
}
