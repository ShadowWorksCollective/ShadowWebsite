const DAY = { day: 'numeric' } as const;
const MONTH = { month: 'short' } as const;
const YEAR = { year: 'numeric' } as const;

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', opts).format(d);

export type DatePrecision = 'day' | 'month' | 'year';

/**
 * The moment an event is over, for the upcoming/past split: the end of its last
 * day, or of its last month/year for month- or year-precision dates. Dates are
 * calendar days (UTC midnight), so in British Summer Time this is 1am UK time.
 */
export function eventEnd(start: Date, end?: Date | null, precision: DatePrecision = 'day'): Date {
  const last = end ?? start;
  const y = last.getUTCFullYear();
  const m = last.getUTCMonth();
  if (precision === 'year') return new Date(Date.UTC(y + 1, 0, 1) - 1);
  if (precision === 'month') return new Date(Date.UTC(y, m + 1, 1) - 1);
  return new Date(Date.UTC(y, m, last.getUTCDate() + 1) - 1);
}

/** Like formatDateRange, but honours a month/year-only precision ("May 2025", "2024"). */
export function formatEventDate(
  start: Date,
  end?: Date | null,
  precision: DatePrecision = 'day',
): string {
  if (precision === 'year') {
    const a = fmt(start, YEAR);
    const b = end ? fmt(end, YEAR) : a;
    return a === b ? a : `${a}–${b}`;
  }
  if (precision === 'month') {
    const a = `${fmt(start, { month: 'long' })} ${fmt(start, YEAR)}`;
    const b = end ? `${fmt(end, { month: 'long' })} ${fmt(end, YEAR)}` : a;
    return a === b ? a : `${a} – ${b}`;
  }
  return formatDateRange(start, end);
}

/** "15 Aug 2026", "15–17 Aug 2026", "28 Jul – 3 Aug 2026", "28 Dec 2025 – 3 Jan 2026". */
export function formatDateRange(start: Date, end?: Date | null): string {
  const startFull = `${fmt(start, DAY)} ${fmt(start, MONTH)} ${fmt(start, YEAR)}`;
  if (!end || start.getTime() === end.getTime()) return startFull;

  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();

  if (sameMonth) {
    return `${fmt(start, DAY)}–${fmt(end, DAY)} ${fmt(end, MONTH)} ${fmt(end, YEAR)}`;
  }
  if (sameYear) {
    return `${fmt(start, DAY)} ${fmt(start, MONTH)} – ${fmt(end, DAY)} ${fmt(end, MONTH)} ${fmt(end, YEAR)}`;
  }
  return `${fmt(start, DAY)} ${fmt(start, MONTH)} ${fmt(start, YEAR)} – ${fmt(end, DAY)} ${fmt(end, MONTH)} ${fmt(end, YEAR)}`;
}

const KIND_LABELS = {
  music: 'Music',
  exhibition: 'Exhibition',
  both: 'Music + Exhibition',
} as const;

export function kindLabel(kind: 'music' | 'exhibition' | 'both'): string {
  return KIND_LABELS[kind];
}

/** Anchor id for a chapter heading; body and gallery headings with the same words match. */
export function chapterId(heading: string): string {
  return (
    'ch-' +
    heading
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '')
  );
}
