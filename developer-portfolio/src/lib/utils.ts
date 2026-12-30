export type ClassValue = string | false | null | undefined;

export function cn(...inputs: readonly ClassValue[]): string {
  return inputs.filter(Boolean).join(" ");
}

export function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  return /\[[A-Z0-9_]+\]/.test(value);
}

