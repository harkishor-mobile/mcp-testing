import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DevicePlatform } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDeviceTokenDto {
  @ApiProperty({
    description: 'FCM registration token issued by Firebase Messaging SDK.',
    minLength: 20,
    maxLength: 512,
  })
  @Transform(trimString)
  @IsString()
  @MinLength(20)
  @MaxLength(512)
  @Matches(/^\S+$/, { message: 'FCM token must not contain whitespace.' })
  token!: string;

  @ApiProperty({ enum: DevicePlatform, example: DevicePlatform.WEB })
  @IsEnum(DevicePlatform)
  platform!: DevicePlatform;

  @ApiPropertyOptional({
    description: 'Optional human-readable device label (e.g. Chrome on macOS).',
    maxLength: 120,
  })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceName?: string;
}

export class RemoveDeviceTokenDto {
  @ApiProperty({
    description: 'FCM registration token to deactivate for the current authenticated user.',
    minLength: 20,
    maxLength: 512,
  })
  @Transform(trimString)
  @IsString()
  @MinLength(20)
  @MaxLength(512)
  @Matches(/^\S+$/, { message: 'FCM token must not contain whitespace.' })
  token!: string;
}

export class UpdatePushPreferenceDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  pushNotificationsEnabled!: boolean;
}

export class DeviceTokenSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: DevicePlatform })
  platform!: DevicePlatform;

  @ApiPropertyOptional({ nullable: true })
  deviceName!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ description: 'Last 4 characters of the token only (never full token).' })
  tokenSuffix!: string;

  @ApiProperty()
  lastSeenAt!: Date;

  @ApiPropertyOptional({ nullable: true })
  lastUsedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class PushNotificationStatusDto {
  @ApiProperty()
  pushNotificationsEnabled!: boolean;

  @ApiProperty()
  fcmConfigured!: boolean;

  @ApiProperty()
  activeDeviceCount!: number;

  @ApiProperty({ type: [DeviceTokenSummaryDto] })
  devices!: DeviceTokenSummaryDto[];
}
