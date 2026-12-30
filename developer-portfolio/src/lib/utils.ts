export type ClassValue = string | false | null | undefined;

export function cn(...inputs: readonly ClassValue[]): string {
  return inputs.filter(Boolean).join(" ");
}
