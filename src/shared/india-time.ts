export const INDIA_TIME_ZONE = 'Asia/Kolkata' as const;

export type IndiaDateParts = Readonly<{
  year: number;
  month: number;
  day: number;
}>;

export type IndiaFyQuarter = Readonly<{
  fy: number;
  quarter: 1 | 2 | 3 | 4;
}>;

const INDIA_OFFSET_MINUTES = 330;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function utcInstant(value: Date | string): Date {
  const instant = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(instant.getTime())) {
    throw new Error('E4 time refusal: invalid UTC instant');
  }
  return instant;
}

export function indiaDateFromInstant(value: Date | string): string {
  const instant = utcInstant(value);
  const indiaMillis = instant.getTime() + INDIA_OFFSET_MINUTES * 60_000;
  const india = new Date(indiaMillis);
  return `${india.getUTCFullYear()}-${pad2(india.getUTCMonth() + 1)}-${pad2(india.getUTCDate())}`;
}

export function parseIndiaDate(date: string): IndiaDateParts {
  if (!DATE_RE.test(date)) {
    throw new Error('E4 time refusal: calendar meaning must be YYYY-MM-DD date');
  }
  const [year, month, day] = date.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error('E4 time refusal: invalid calendar date');
  }
  return { year, month, day };
}

export function indiaFyForDate(date: string): number {
  const { year, month } = parseIndiaDate(date);
  return month >= 4 ? year : year - 1;
}

export function indiaFyQuarterForDate(date: string): IndiaFyQuarter {
  const { month } = parseIndiaDate(date);
  const fy = indiaFyForDate(date);
  if (month >= 4 && month <= 6) return { fy, quarter: 1 };
  if (month >= 7 && month <= 9) return { fy, quarter: 2 };
  if (month >= 10 && month <= 12) return { fy, quarter: 3 };
  return { fy, quarter: 4 };
}

export function indiaToday(now: Date | string = new Date()): string {
  return indiaDateFromInstant(now);
}

function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}
