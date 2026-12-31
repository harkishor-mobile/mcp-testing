import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookingStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateBookingDto {
  @ApiProperty({ description: 'ACTIVE business UUID.' })
  @IsUUID('all')
  businessId!: string;

  @ApiProperty({ description: 'Active service UUID belonging to the business.' })
  @IsUUID('all')
  serviceId!: string;

  @ApiProperty({
    example: '2027-01-15T15:00:00.000Z',
    description: 'ISO-8601 UTC start timestamp matching a valid available slot.',
  })
  @IsDateString()
  startAt!: string;

  @ApiPropertyOptional({ maxLength: 500, example: 'Please focus on upper back.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  customerNotes?: string;
}

export class CancelBookingDto {
  @ApiPropertyOptional({ maxLength: 500, example: 'Schedule conflict.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export type BookingSortField =
  | 'createdAt'
  | 'startAt'
  | 'endAt'
  | 'bookingNumber'
  | 'status';

export class ListBookingsQueryDto {
  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ description: 'Filter by service UUID.' })
  @IsOptional()
  @IsUUID('all')
  serviceId?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Case-insensitive search by bookingNumber, service name, or (customer view) business name.',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: '2027-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ example: '2027-02-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({
    enum: ['createdAt', 'startAt', 'endAt', 'bookingNumber', 'status'],
    default: 'startAt',
  })
  @IsOptional()
  @IsIn(['createdAt', 'startAt', 'endAt', 'bookingNumber', 'status'])
  sortBy?: BookingSortField = 'startAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export interface BookingRefundView {
  id: string;
  amountCents: number;
  currency: string;
  reason: string;
  status: string;
  succeededAt: Date | null;
  createdAt: Date;
}

export interface BookingPaymentView {
  id: string;
  status: string;
  amountCents: number;
  refundedAmountCents: number;
  currency: string;
  paidAt: Date | null;
  refundedAt: Date | null;
  failureReason: string | null;
  anomalyFlag: boolean;
}

export interface BookingResponseView {
  id: string;
  bookingNumber: string;
  businessId: string;
  businessName?: string;
  businessSlug?: string;
  serviceId: string;
  customerId: string;
  serviceNameSnapshot: string;
  serviceDurationMinutesSnapshot: number;
  cancellationHoursSnapshot: number;
  bufferMinutesSnapshot: number;
  startAt: Date;
  endAt: Date;
  timezone: string;
  subtotalCents: number;
  taxCents: number;
  platformFeeCents: number;
  totalCents: number;
  currency: string;
  status: BookingStatus;
  customerNotes: string | null;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  completedAt: Date | null;
  noShowMarkedAt: Date | null;
  autoCompleted: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  payment: BookingPaymentView | null;
  refunds: BookingRefundView[];
  checkoutUrl?: string;
}
