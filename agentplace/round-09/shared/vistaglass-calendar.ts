// Exact-date classification for the Vistaglass reference rates.
// Uses only the supplied rules: peak April–November, off-peak December–March,
// and the Monday–Thursday / Friday–Sunday / Saturday day categories.
// No holiday, blackout or availability data is supplied, so none is inferred.
import { seasonForMonth, type Season, type Day } from './vistaglass-pricing.ts';

export interface EventDate {
  iso: string;
  season: Season;
  day: Day;
  weekday: number; // 0 Sunday … 6 Saturday
  label: string; // e.g. "Saturday, October 17, 2026"
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const fmt = new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

function toDate(iso: string): Date {
  const m = ISO.exec(iso);
  if (!m) throw new RangeError('Use an exact date in YYYY-MM-DD form.');
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) throw new RangeError('That calendar date does not exist.');
  if (y < 2024 || y > 2035) throw new RangeError('Choose a wedding date between 2024 and 2035.');
  return date;
}

export function dayCategory(weekday: number): Day {
  return weekday === 6 ? 'saturday' : weekday === 5 || weekday === 0 ? 'fridaySunday' : 'weekday';
}

export function classifyEventDate(iso: string): EventDate {
  const date = toDate(iso);
  const weekday = date.getUTCDay();
  return { iso, season: seasonForMonth(date.getUTCMonth() + 1), day: dayCategory(weekday), weekday, label: fmt.format(date) };
}

export function isEventDate(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  try { classifyEventDate(v); return true; } catch { return false; }
}

export function shiftDate(iso: string, days: number): string {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
