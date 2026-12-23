/**
 * Dates that may leave out the day, or the day and month: "2025", "2025-03"
 * or "2025-03-01". The database holds the first day of the period and how much
 * of it was given; everything outside the database uses the string.
 */

export type DatePrecision = "year" | "month" | "day";

const PRECISION_LENGTH: Record<DatePrecision, number> = {
  day: 10,
  month: 7,
  year: 4,
};

/** Whether a string is a real year, month or day */
export const isPartialDate = (value: string) => {
  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) return false;

  const date = new Date(value);

  // Some engines roll 2025-02-30 over to March instead of rejecting it
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Whether a string is a real year or month, with no day */
export const isPartialMonth = (value: string) =>
  value.length <= PRECISION_LENGTH.month && isPartialDate(value);

/** How much of a valid partial date was given */
export const partialDatePrecision = (value: string): DatePrecision => {
  if (value.length === PRECISION_LENGTH.year) return "year";

  return value.length === PRECISION_LENGTH.month ? "month" : "day";
};

/** "2025-03" -> the two values to store */
export const parsePartialDate = (
  value?: string | null,
): { date: Date | null; precision: DatePrecision } =>
  value
    ? { date: new Date(value), precision: partialDatePrecision(value) }
    : { date: null, precision: "day" };

/** The two stored values -> "2025-03" */
export const formatPartialDate = (date: Date | null, precision: string) =>
  date
    ? date
        .toISOString()
        .slice(0, PRECISION_LENGTH[precision as DatePrecision] ?? 10)
    : null;

/**
 * Whether the end is on or after the start, as far as both dates tell: a
 * project can start in "2025-03" and end in "2025"
 */
export const isPartialDateRange = (
  start?: string | null,
  end?: string | null,
) => {
  if (!start || !end) return true;

  const length = Math.min(start.length, end.length);

  return end.slice(0, length) >= start.slice(0, length);
};
