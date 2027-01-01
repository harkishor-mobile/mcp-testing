import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trimAndLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @ApiProperty({ example: 'alice@example.com' })
  @Transform(trimAndLower)
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ minLength: 8, maxLength: 128, example: 'StrongPass1!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: 'Alice' })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Smith' })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @ApiPropertyOptional({ example: '+1 512-555-0100', maxLength: 30 })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiProperty({
    enum: [UserRole.CUSTOMER, UserRole.BUSINESS_OWNER],
    example: UserRole.CUSTOMER,
    description: 'Self-registration as ADMIN is strictly forbidden.',
  })
  @IsIn([UserRole.CUSTOMER, UserRole.BUSINESS_OWNER])
  role!: 'CUSTOMER' | 'BUSINESS_OWNER';
}

export class LoginDto {
  @ApiProperty({ example: 'alice@example.com' })
  @Transform(trimAndLower)
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'StrongPass1!' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    example: 'OPAQUE_REFRESH_TOKEN',
    description: 'Opaque cryptographically random refresh token returned in JSON.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  refreshToken!: string;
}

export class LogoutDto {
  @ApiProperty({
    example: 'OPAQUE_REFRESH_TOKEN',
    description: 'Opaque refresh token for the session family to revoke.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  refreshToken!: string;
}

export class VerifyEmailDto {
  @ApiProperty({ example: 'alice@example.com' })
  @Transform(trimAndLower)
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: '123456', description: '6-digit verification OTP' })
  @Transform(trimString)
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit numeric code.' })
  otp!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'alice@example.com' })
  @Transform(trimAndLower)
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email!: string;
}

export class VerifyResetOtpDto {
  @ApiProperty({ example: 'alice@example.com' })
  @Transform(trimAndLower)
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: '083417', description: '6-digit password recovery OTP' })
  @Transform(trimString)
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'Recovery code must be a 6-digit numeric code.' })
  otp!: string;
}

export class VerifyResetOtpResponseDto {
  @ApiProperty({
    description: 'Short-lived, single-use reset authorization token (10 minutes).',
    example: 'OPAQUE_RESET_AUTH_TOKEN',
  })
  resetToken!: string;

  @ApiProperty({ example: 600, description: 'Authorization TTL in seconds.' })
  expiresIn!: number;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Short-lived single-use reset authorization token from /auth/verify-reset-otp',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  token!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;

  @ApiPropertyOptional({
    description:
      'Optional current-device opaque refresh token. If valid and owned by the caller, all other sessions are revoked and this session is rotated.',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  refreshToken?: string;
}

export class AuthUserResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiPropertyOptional({ nullable: true })
  phone!: string | null;

  @ApiProperty({ enum: UserRole })
  role!: UserRole;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty()
  emailVerified!: boolean;

  @ApiProperty()
  hasBusiness!: boolean;

  @ApiProperty()
  createdAt!: Date;
}

export class TokenPairResponseDto {
  @ApiProperty({ example: 'JWT_ACCESS_TOKEN' })
  accessToken!: string;

  @ApiProperty({ example: 'OPAQUE_REFRESH_TOKEN' })
  refreshToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 900 })
  expiresIn!: number;
}

export class AuthSessionResponseDto extends TokenPairResponseDto {
  @ApiProperty({ type: AuthUserResponseDto })
  user!: AuthUserResponseDto;
}

export class ChangePasswordResponseDto {
  @ApiPropertyOptional({ example: 'JWT_ACCESS_TOKEN' })
  accessToken?: string;

  @ApiPropertyOptional({ example: 'OPAQUE_REFRESH_TOKEN' })
  refreshToken?: string;

  @ApiPropertyOptional({ example: 'Bearer' })
  tokenType?: 'Bearer';

  @ApiPropertyOptional({ example: 900 })
  expiresIn?: number;

  @ApiPropertyOptional({ example: true })
  sessionsRevoked?: boolean;
}
