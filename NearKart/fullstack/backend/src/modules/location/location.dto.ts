import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AutocompleteQueryDto {
  @ApiProperty({
    example: 'South Congress Austin',
    minLength: 3,
    maxLength: 100,
    description: 'Address search text (biased to Greater Austin, TX).',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(3, { message: 'Search query must be at least 3 characters.' })
  @MaxLength(100)
  q!: string;

  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 10, default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number = 5;
}

export class GeocodeQueryDto {
  @ApiProperty({
    example: '100 Congress Ave, Austin, TX 78701',
    minLength: 5,
    maxLength: 300,
  })
  @Transform(trimString)
  @IsString()
  @MinLength(5, { message: 'Address must be at least 5 characters.' })
  @MaxLength(300)
  address!: string;
}

export class NormalizedAddressDto {
  @ApiProperty({ example: '100 Congress Ave, Austin, TX 78701, United States' })
  formattedAddress!: string;

  @ApiProperty({ example: '100 Congress Ave' })
  addressLine1!: string;

  @ApiProperty({ example: 'Austin' })
  city!: string;

  @ApiProperty({ example: 'TX' })
  state!: string;

  @ApiProperty({ example: '78701' })
  postalCode!: string;

  @ApiProperty({ example: 'US' })
  country!: string;

  @ApiProperty({ example: 30.263651 })
  latitude!: number;

  @ApiProperty({ example: -97.744873 })
  longitude!: number;

  @ApiPropertyOptional({ example: '5194c5b2...' })
  placeId?: string;

  @ApiProperty({ example: true })
  withinGreaterAustin!: boolean;
}
