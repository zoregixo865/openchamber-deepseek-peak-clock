/**
 * DeepSeek peak / off-peak billing schedule.
 *
 * Source: https://api-docs.deepseek.com/quick_start/pricing
 *   Peak: 01:00-04:00 and 06:00-10:00 UTC, Monday-Friday, excluding Chinese
 *   public holidays. Everything else, including weekends and holidays in full,
 *   is off-peak. Off-peak is the base rate; peak costs twice it.
 *
 * DeepSeek publishes the schedule against a Beijing working day, so all of the
 * day/week logic below is evaluated in Beijing time (UTC+8, no DST). Only the
 * result is converted back to an absolute instant, which the UI renders in the
 * viewer's own time zone.
 */

import { CN_HOLIDAYS, type Holiday } from './holidays.ts';

export { CN_HOLIDAYS, CN_HOLIDAYS_2026 } from './holidays.ts';
export type { Holiday, HolidayRange } from './holidays.ts';

export type PeakState = {
  peak: boolean;
  /** Short human-readable explanation, English. */
  reason: string;
  /** Holiday label when the day is a Chinese public holiday, else null. */
  holiday: string | null;
  weekend: boolean;
};

/** Epoch-millisecond interval, `start` inclusive and `end` exclusive. */
export type TimeInterval = { start: number; end: number };

/** Peak windows as minutes since Beijing midnight. */
export const PEAK_WINDOWS_MINUTES: ReadonlyArray<readonly [number, number]> = [
  [9 * 60, 12 * 60],
  [14 * 60, 18 * 60],
];

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const BJ_OFFSET_MINUTES = 8 * 60;
const BJ_OFFSET_MS = BJ_OFFSET_MINUTES * MINUTE_MS;
/** Spring Festival runs nine days; 20 days of headroom is plenty. */
const MAX_LOOKAHEAD_DAYS = 20;

/** Times of day (minutes since Beijing midnight) where the billing state can change. */
const SWITCH_BOUNDARY_MINUTES: readonly number[] = PEAK_WINDOWS_MINUTES.flatMap(
  ([start, end]) => [start, end],
);

const pad2 = (value: number): string => (value < 10 ? `0${value}` : String(value));

/** Wall-clock parts of `date` in Beijing time. */
export const beijingParts = (date: Date): {
  year: number;
  month: number;
  day: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  /** Minutes since Beijing midnight. */
  minutes: number;
} => {
  const shifted = new Date(date.getTime() + BJ_OFFSET_MINUTES * MINUTE_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
};

export const beijingDateString = (date: Date): string => {
  const parts = beijingParts(date);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
};

/** Beijing calendar day index containing `timeMs` (day 0 = 1970-01-01 Beijing). */
const beijingDayIndex = (timeMs: number): number => Math.floor((timeMs + BJ_OFFSET_MS) / DAY_MS);

/** Epoch ms of 00:00 Beijing time on Beijing day `dayIndex`. */
const beijingDayMidnightMs = (dayIndex: number): number => dayIndex * DAY_MS - BJ_OFFSET_MS;

const beijingDateStringForDay = (dayIndex: number): string => {
  const date = new Date(dayIndex * DAY_MS);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
};

const beijingWeekdayForDay = (dayIndex: number): number => new Date(dayIndex * DAY_MS).getUTCDay();

export const findHoliday = (
  dateString: string,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): Holiday | null => holidays.find((holiday) => dateString >= holiday.from && dateString <= holiday.to) ?? null;

export const peakStateAt = (
  date: Date,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): PeakState => {
  const parts = beijingParts(date);
  const holiday = findHoliday(beijingDateString(date), holidays);
  if (holiday) {
    return { peak: false, reason: `${holiday.label}: off-peak all day`, holiday: holiday.label, weekend: false };
  }
  if (parts.weekday === 0 || parts.weekday === 6) {
    return { peak: false, reason: 'Weekend: off-peak all day', holiday: null, weekend: true };
  }
  const inPeak = PEAK_WINDOWS_MINUTES.some(([start, end]) => parts.minutes >= start && parts.minutes < end);
  return {
    peak: inPeak,
    reason: inPeak ? 'Inside a weekday peak window' : 'Outside the weekday peak windows',
    holiday: null,
    weekend: false,
  };
};

/** Peak intervals on one Beijing calendar day, in ascending order. */
const peakSegmentsForBeijingDay = (
  dayIndex: number,
  holidays: readonly Holiday[],
): TimeInterval[] => {
  if (findHoliday(beijingDateStringForDay(dayIndex), holidays)) return [];
  const weekday = beijingWeekdayForDay(dayIndex);
  if (weekday === 0 || weekday === 6) return [];
  const midnight = beijingDayMidnightMs(dayIndex);
  return PEAK_WINDOWS_MINUTES.map(([start, end]) => ({
    start: midnight + start * MINUTE_MS,
    end: midnight + end * MINUTE_MS,
  }));
};

/**
 * Peak intervals overlapping `[startMs, endMs)`, clipped to that window and
 * sorted ascending. Uses Beijing day boundaries rather than a minute scan.
 */
export const peakSegmentsBetween = (
  startMs: number,
  endMs: number,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): TimeInterval[] => {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];
  const firstDay = beijingDayIndex(startMs);
  const lastDay = beijingDayIndex(Math.ceil(endMs) - 1);
  const segments: TimeInterval[] = [];
  for (let day = firstDay; day <= lastDay; day += 1) {
    for (const segment of peakSegmentsForBeijingDay(day, holidays)) {
      const start = Math.max(segment.start, startMs);
      const end = Math.min(segment.end, endMs);
      if (start < end) segments.push({ start, end });
    }
  }
  return segments;
};

const previousPeakEndAtOrBefore = (
  timeMs: number,
  holidays: readonly Holiday[],
): number | null => {
  const firstDay = beijingDayIndex(timeMs);
  for (let day = firstDay; day >= firstDay - MAX_LOOKAHEAD_DAYS; day -= 1) {
    const segments = peakSegmentsForBeijingDay(day, holidays);
    for (let index = segments.length - 1; index >= 0; index -= 1) {
      const end = segments[index].end;
      if (end <= timeMs) return end;
    }
  }
  return null;
};

const nextPeakStartAfter = (
  timeMs: number,
  holidays: readonly Holiday[],
): number | null => {
  const firstDay = beijingDayIndex(timeMs);
  for (let day = firstDay; day <= firstDay + MAX_LOOKAHEAD_DAYS; day += 1) {
    for (const segment of peakSegmentsForBeijingDay(day, holidays)) {
      if (segment.start > timeMs) return segment.start;
    }
  }
  return null;
};

const peakEndContaining = (
  timeMs: number,
  holidays: readonly Holiday[],
): number | null => {
  const day = beijingDayIndex(timeMs);
  for (const segment of peakSegmentsForBeijingDay(day, holidays)) {
    if (timeMs >= segment.start && timeMs < segment.end) return segment.end;
  }
  return null;
};

/**
 * The off-peak run containing `date`, or null when `date` is inside peak.
 * A run is a maximal contiguous off-peak span `[start, end)` in epoch ms; it can
 * last days across weekends and holidays.
 */
export const offPeakRunAt = (
  date: Date,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): TimeInterval | null => {
  const timeMs = date.getTime();
  if (peakStateAt(date, holidays).peak) return null;
  const start = previousPeakEndAtOrBefore(timeMs, holidays);
  const end = nextPeakStartAfter(timeMs, holidays);
  if (start === null || end === null || end <= start) return null;
  return { start, end };
};

/**
 * The next off-peak run after `date`: the current run when already off-peak,
 * otherwise the run that starts when the current peak window ends.
 */
export const nextOffPeakRun = (
  date: Date,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): TimeInterval | null => {
  const timeMs = date.getTime();
  if (!peakStateAt(date, holidays).peak) return offPeakRunAt(date, holidays);
  const start = peakEndContaining(timeMs, holidays);
  if (start === null) return null;
  const end = nextPeakStartAfter(start, holidays);
  if (end === null || end <= start) return null;
  return { start, end };
};

/**
 * First instant strictly after `date` at which the billing period flips.
 * State only changes at Beijing 09:00, 12:00, 14:00, or 18:00, so walking those
 * boundaries is exact without a minute-by-minute scan.
 */
export const nextSwitchAt = (
  date: Date,
  holidays: readonly Holiday[] = CN_HOLIDAYS,
): number | null => {
  const nowMs = date.getTime();
  const current = peakStateAt(date, holidays).peak;
  const limit = nowMs + MAX_LOOKAHEAD_DAYS * DAY_MS;
  const firstDay = beijingDayIndex(nowMs);
  for (let day = firstDay; ; day += 1) {
    const midnight = beijingDayMidnightMs(day);
    if (midnight + SWITCH_BOUNDARY_MINUTES[0] * MINUTE_MS > limit) return null;
    for (const minutes of SWITCH_BOUNDARY_MINUTES) {
      const time = midnight + minutes * MINUTE_MS;
      if (time <= nowMs) continue;
      if (time > limit) return null;
      if (peakStateAt(new Date(time), holidays).peak !== current) return time;
    }
  }
};

/** "2h 14m", "14m", "45s" — a compact countdown. */
export const formatCountdown = (milliseconds: number): string => {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${totalSeconds}s`;
};
