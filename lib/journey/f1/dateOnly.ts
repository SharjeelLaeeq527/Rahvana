/**
 * Date-only helpers shared by the F-1 pure helpers (SEVIS fee window, start date timeline).
 *
 * Dates are compared as UTC calendar days so a value entered late in the day does not shift by a
 * day depending on the viewer's timezone.
 */

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a YYYY-MM-DD string or a Date into a UTC midnight timestamp, or null when invalid. */
export function utcDay(value: string | Date | null | undefined): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  }
  const match = DATE_ONLY.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const ts = Date.UTC(Number(y), Number(m) - 1, Number(d));
  const back = new Date(ts);
  // Reject impossible dates such as 2026-02-31 (Date.UTC would roll them over).
  if (back.getUTCFullYear() !== Number(y) || back.getUTCMonth() !== Number(m) - 1 || back.getUTCDate() !== Number(d)) {
    return null;
  }
  return ts;
}

/** UTC midnight timestamp -> YYYY-MM-DD. */
export function isoDay(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both UTC midnight timestamps); negative when `to` is earlier. */
export function daysBetween(from: number, to: number): number {
  return Math.round((to - from) / MS_PER_DAY);
}
