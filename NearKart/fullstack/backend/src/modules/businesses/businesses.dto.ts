import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BusinessStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimAndLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export type BusinessSearchSort =
  | 'relevance'
  | 'distance'
  | 'rating'
  | 'price'
  | 'name'
  | 'createdAt';

export class SearchBusinessesQueryDto {
  @ApiPropertyOptional({ maxLength: 100, example: 'balayage', description: 'Keyword search (name, description, city, address, service name).' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ maxLength: 100, example: 'salon', description: 'Alias for q (standardized list search parameter).' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: 'Austin', maxLength: 100 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'hair-salon-styling' })
  @IsOptional()
  @Transform(trimAndLower)
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional({ example: 30.2672 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({ example: -97.7431 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({ example: 15, minimum: 1, maximum: 50, default: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50)
  radiusMiles?: number;

  @ApiPropertyOptional({ example: 2000, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPriceCents?: number;

  @ApiPropertyOptional({ example: 25000, minimum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  maxPriceCents?: number;

  @ApiPropertyOptional({ example: 4, minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({
    enum: ['relevance', 'distance', 'rating', 'price', 'name', 'createdAt'],
    default: 'relevance',
  })
  @IsOptional()
  @IsIn(['relevance', 'distance', 'rating', 'price', 'name', 'createdAt'])
  sort?: BusinessSearchSort = 'relevance';

  @ApiPropertyOptional({
    enum: ['name', 'rating', 'price', 'distance', 'createdAt'],
    description: 'Standardized sort field alias (overridden by explicit sort if both provided).',
  })
  @IsOptional()
  @IsIn(['name', 'rating', 'price', 'distance', 'createdAt'])
  sortBy?: 'name' | 'rating' | 'price' | 'distance' | 'createdAt';

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    description: 'Sort direction when using sortBy (allowlisted: asc or desc).',
  })
  @IsOptional()
  @Transform(trimAndLower)
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 12, minimum: 1, maximum: 100, default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 12;
}

export class CreateBusinessDto {
  @ApiProperty({ example: 'Austin Glow Studio' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiProperty({ example: 'Modern beauty and skincare studio in South Congress, Austin.' })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ type: [String], description: '1 to 5 active category UUIDs.' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  categoryIds!: string[];

  @ApiProperty({ example: '+15125550123' })
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(30)
  phone!: string;

  @ApiProperty({ example: 'hello@austinglow.example' })
  @Transform(trimAndLower)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: '1200 S Congress Ave' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  addressLine1!: string;

  @ApiPropertyOptional({ example: 'Suite 200' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(255)
  addressLine2?: string;

  @ApiProperty({ example: 'Austin' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @ApiProperty({ example: 'TX' })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(10)
  state!: string;

  @ApiProperty({ example: '78704' })
  @Transform(trimString)
  @IsString()
  @MinLength(5)
  @MaxLength(20)
  postalCode!: string;

  @ApiPropertyOptional({ example: 'US', default: 'US' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(2)
  country?: string = 'US';
}

export class UpdateBusinessDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  categoryIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(10)
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimAndLower)
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  addressLine1?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(255)
  addressLine2?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(10)
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(5)
  @MaxLength(20)
  postalCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(2)
  country?: string;

  @ApiPropertyOptional({ enum: [12, 24, 48], example: 24 })
  @IsOptional()
  @IsInt()
  @IsIn([12, 24, 48])
  cancellationHours?: 12 | 24 | 48;

  @ApiPropertyOptional({ enum: [15, 30, 60], example: 15 })
  @IsOptional()
  @IsInt()
  @IsIn([15, 30, 60])
  slotIntervalMinutes?: 15 | 30 | 60;

  @ApiPropertyOptional({ minimum: 0, maximum: 10080, example: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10080)
  minLeadTimeMinutes?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 120, example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  bufferMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 365, example: 90 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  maxAdvanceDays?: number;
}

export class ReorderBusinessImagesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(15)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  imageIds!: string[];

  @ApiProperty({ description: 'Must be one of imageIds; becomes the single isCover=true image.' })
  @IsUUID('all')
  coverImageId!: string;
}

export class BusinessImageAltDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  altText?: string;
}

export class BusinessImageDto {
  id!: string;
  imageUrl!: string;
  thumbnailUrl!: string;
  altText!: string | null;
  displayOrder!: number;
  isCover!: boolean;
}

export class PublicBusinessCardDto {
  id!: string;
  name!: string;
  slug!: string;
  city!: string;
  state!: string;
  latitude!: number;
  longitude!: number;
  isVerified!: boolean;
  averageRating!: number;
  reviewCount!: number;
  startingPriceCents!: number | null;
  distanceMiles!: number | null;
  coverImage!: BusinessImageDto | null;
  categories!: Array<{ id: string; name: string; slug: string }>;
}

export class OwnerReadinessChecklistDto {
  hasGeocodedAddress!: boolean;
  hasActiveService!: boolean;
  hasOperatingHours!: boolean;
  readyForReview!: boolean;
}

export class OwnerBusinessResponseDto {
  id!: string;
  name!: string;
  slug!: string;
  description!: string;
  phone!: string;
  email!: string;
  addressLine1!: string;
  addressLine2!: string | null;
  city!: string;
  state!: string;
  postalCode!: string;
  country!: string;
  latitude!: number;
  longitude!: number;
  timezone!: string;
  status!: BusinessStatus;
  isVerified!: boolean;
  submittedForReviewAt!: Date | null;
  approvedAt!: Date | null;
  cancellationHours!: number;
  slotIntervalMinutes!: number;
  minLeadTimeMinutes!: number;
  bufferMinutes!: number;
  maxAdvanceDays!: number;
  averageRating!: number;
  reviewCount!: number;
  categories!: Array<{ id: string; name: string; slug: string }>;
  images!: BusinessImageDto[];
  readiness!: OwnerReadinessChecklistDto;
}
