import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AvailabilityQueryDto {
  @ApiProperty({ description: 'Active service UUID.' })
  @IsUUID('all')
  serviceId!: string;

  @ApiProperty({ example: '2027-01-15', description: 'Local date in business timezone (YYYY-MM-DD).' })
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be formatted as YYYY-MM-DD.' })
  date!: string;
}

export class DayHoursInputDto {
  @ApiProperty({ example: 1, description: '0 = Sunday ... 6 = Saturday', minimum: 0, maximum: 6 })
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @ApiProperty({ example: false })
  @IsBoolean()
  isClosed!: boolean;

  @ApiPropertyOptional({ example: '09:00', nullable: true, description: '24h HH:mm (required when open).' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'openTime must be formatted as HH:mm.' })
  openTime?: string | null;

  @ApiPropertyOptional({ example: '18:00', nullable: true, description: '24h HH:mm (required when open).' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'closeTime must be formatted as HH:mm.' })
  closeTime?: string | null;
}

export class ReplaceBusinessHoursDto {
  @ApiProperty({ type: [DayHoursInputDto], description: 'Up to 7 unique weekday entries (0=Sun...6=Sat).' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => DayHoursInputDto)
  hours!: DayHoursInputDto[];
}

export class ListBlockedTimesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: '2027-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ example: '2027-03-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({ default: false, description: 'Include past blocked times when true.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @Type(() => Boolean)
  @IsBoolean()
  includePast?: boolean = false;

  @ApiPropertyOptional({ enum: ['startAt', 'endAt', 'createdAt'], default: 'startAt' })
  @IsOptional()
  @IsIn(['startAt', 'endAt', 'createdAt'])
  sortBy?: 'startAt' | 'endAt' | 'createdAt' = 'startAt';
}

export class CreateBlockedTimeDto {
  @ApiProperty({ example: '2027-01-20T15:00:00.000Z', description: 'ISO-8601 UTC start timestamp.' })
  @IsDateString()
  startAt!: string;

  @ApiProperty({ example: '2027-01-20T19:00:00.000Z', description: 'ISO-8601 UTC end timestamp.' })
  @IsDateString()
  endAt!: string;

  @ApiPropertyOptional({ example: 'Staff training', maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class AvailableSlotDto {
  startAtUtc!: string;
  endAtUtc!: string;
  displayTime!: string;
}

export class AvailabilityResponseDto {
  timezone!: string;
  date!: string;
  slots!: AvailableSlotDto[];
}

export class ImpactedBookingWarningDto {
  id!: string;
  bookingNumber!: string;
  startAt!: Date;
  endAt!: Date;
}
