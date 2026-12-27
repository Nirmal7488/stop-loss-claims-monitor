import { Prisma } from '@prisma/client';

/**
 * Parses a date string in MM/DD/YYYY format into a UTC midnight Date.
 * Returns null if the format or calendar date is invalid.
 */
export function parseMmDdYyyy(value: string): Date | null {
  const trimmed = value.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;

  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  return buildValidatedUtcDate(year, month, day);
}

/**
 * Parses a date string in YYYY-MM-DD format into a UTC midnight Date.
 * Returns null if the format or calendar date is invalid.
 */
export function parseIsoDate(value: string): Date | null {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return buildValidatedUtcDate(year, month, day);
}

function buildValidatedUtcDate(
  year: number,
  month: number,
  day: number,
): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Parses currency strings like "14,455.00", "$615.09", "$12,693.10", "-120.50"
 * into a normalized fixed-2-decimal string (e.g. "14455.00").
 * Returns null for invalid values such as "N/A" or empty strings.
 */
export function parseCurrencyAmount(value: string): string | null {
  const cleaned = value.trim().replace(/[$,]/g, '');
  if (!cleaned || !/^-?\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  try {
    return new Prisma.Decimal(cleaned).toFixed(2);
  } catch {
    return null;
  }
}

export function parseNonNegativeInt(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
