import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';

export interface FormErrorState {
  fields: Record<string, string>;
  message: string | null;
}

/** Splits an API failure (ADR-17 `errors[]`) into per-field messages and one form-level message. */
export function toFormErrors(error: unknown, fieldNames: readonly string[]): FormErrorState {
  if (!(error instanceof ApiClientError)) {
    return { fields: {}, message: strings.errors.generic };
  }
  if (error.status === 429) {
    return { fields: {}, message: strings.errors.tooManyAttempts };
  }

  const fields: Record<string, string> = {};
  for (const item of error.errors) {
    if (fieldNames.includes(item.field) && !fields[item.field]) {
      fields[item.field] = item.message;
    }
  }
  return { fields, message: Object.keys(fields).length > 0 ? null : error.message };
}
