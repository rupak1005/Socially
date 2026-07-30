import { format, formatDistanceToNowStrict, isThisYear } from "date-fns";

/**
 * Display formatting.
 *
 * Centralised because the original code formatted the same values three different ways
 * in three files (`formatDistanceToNow(d) + " ago"`, `formatDistanceToNow(d, {addSuffix:true})`,
 * and a commented-out third variant), which is how an interface starts to feel inconsistent
 * without anyone being able to point at the reason.
 */

/**
 * Relative time for content timestamps: `3m`, `5h`, `2d`.
 *
 * `Strict` avoids date-fns' fuzzy "about"/"almost" prefixes, which are noise at the
 * density of a feed. Past ~7 days a relative value stops being useful ("47 days ago"
 * requires mental arithmetic), so it switches to an absolute date, and drops the year
 * when it is the current one.
 */
const RELATIVE_CUTOFF_DAYS = 7;
const MS_PER_DAY = 86_400_000;

export const formatTimestamp = (value: Date | string): string => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const ageInDays = (Date.now() - date.getTime()) / MS_PER_DAY;

  if (ageInDays > RELATIVE_CUTOFF_DAYS) {
    return isThisYear(date) ? format(date, "d MMM") : format(date, "d MMM yyyy");
  }

  return formatDistanceToNowStrict(date, { roundingMethod: "floor" })
    .replace(/ seconds?$/, "s")
    .replace(/ minutes?$/, "m")
    .replace(/ hours?$/, "h")
    .replace(/ days?$/, "d");
};

/** Full timestamp for `<time dateTime>` tooltips and screen readers. */
export const formatAbsoluteTimestamp = (value: Date | string): string => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, "d MMMM yyyy 'at' HH:mm");
};

/** "Joined March 2024" — profile membership date. */
export const formatMonthYear = (value: Date | string): string => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, "MMMM yyyy");
};

/**
 * Compact counts: `1.2K`, `3.4M`. Uses `Intl` rather than hand-rolled division so the
 * output is locale-correct, and stays stable between server and client render because
 * the locale is pinned — a floating locale is a classic hydration-mismatch source.
 */
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatCount = (value: number): string => compactFormatter.format(value);

/**
 * Count with a correctly pluralised noun: `1 follower`, `2 followers`.
 * Small helper, but it removes a dozen inline ternaries and the bugs they attract.
 */
export const pluralize = (count: number, singular: string, plural = `${singular}s`): string =>
  `${formatCount(count)} ${count === 1 ? singular : plural}`;
