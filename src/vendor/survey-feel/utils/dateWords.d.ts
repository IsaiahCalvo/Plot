// Plot's types for Survey's dateWords.js (copied byte for byte by scripts/sync-survey-feel.mjs).
export function dateWords(date: Date, locale: string | undefined, options: Intl.DateTimeFormatOptions): string;
/** Whole days on the calendar from one moment to a later one: 11 PM to 1 AM is one. */
export function daysApart(ms: number, now?: number): number;
export function shortDate(value: number | string | Date, options?: { now?: number; time?: boolean }): string;
