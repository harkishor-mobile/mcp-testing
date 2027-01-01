/**
 * Unified JSON API response envelope & pagination types (ADR-17)
 * plus Bearer token contract types (ADR-18).
 */
export interface ValidationErrorItem {
  field: string;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  status: number;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  status: number;
  message: string;
  errors?: ValidationErrorItem[];
  timestamp: string;
}

export interface PaginatedData<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type UserRole = 'CUSTOMER' | 'BUSINESS_OWNER' | 'ADMIN';

/** What the browser receives. The refresh token stays in the encrypted cookie (ADR-18 W1). */
export interface AccessGrant {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}
