import { describe, expect, test } from 'bun:test';

import {
  HOLIDAYS_COVERED_THROUGH,
  isHolidayListCovering,
} from './holidays.ts';
import {
  beijingDateString,
  findHoliday,
  formatCountdown,
  nextOffPeakRun,
  nextSwitchAt,
  offPeakRunAt,
  peakSegmentsBetween,
  peakStateAt,
} from './peak.ts';

const at = (iso: string) => new Date(iso);

describe('peakStateAt', () => {
  test('Tuesday 10:00 Beijing is peak', () => {
    // 2026-09-22 is a Tuesday.
    expect(peakStateAt(at('2026-09-22T02:00:00Z')).peak).toBe(true);
  });

  test('Tuesday 13:00 Beijing is off-peak (between windows)', () => {
    expect(peakStateAt(at('2026-09-22T05:00:00Z')).peak).toBe(false);
  });

  test('Tuesday 14:00 Beijing is peak again', () => {
    expect(peakStateAt(at('2026-09-22T06:00:00Z')).peak).toBe(true);
  });

  test('window edges: 09:00 in, 12:00 out, 14:00 in, 18:00 out', () => {
    expect(peakStateAt(at('2026-09-22T01:00:00Z')).peak).toBe(true);
    expect(peakStateAt(at('2026-09-22T04:00:00Z')).peak).toBe(false);
    expect(peakStateAt(at('2026-09-22T06:00:00Z')).peak).toBe(true);
    expect(peakStateAt(at('2026-09-22T10:00:00Z')).peak).toBe(false);
  });

  test('Saturday is off-peak all day', () => {
    // 2026-10-17 is a Saturday.
    const state = peakStateAt(at('2026-10-17T02:00:00Z'));
    expect(state.peak).toBe(false);
    expect(state.reason).toBe('Weekend: off-peak all day');
  });

  test('Chinese public holiday is off-peak all day', () => {
    // 2026-09-25 is Mid-Autumn Festival (Friday).
    const state = peakStateAt(at('2026-09-25T02:00:00Z'));
    expect(state.peak).toBe(false);
    expect(state.holiday).toBe('Mid-Autumn Festival');
  });
});

describe('nextSwitchAt', () => {
  test('inside first peak window -> 12:00 Beijing', () => {
    expect(nextSwitchAt(at('2026-09-22T02:00:00Z'))).toBe(Date.parse('2026-09-22T04:00:00Z'));
  });

  test('between windows -> 14:00 Beijing', () => {
    expect(nextSwitchAt(at('2026-09-22T05:00:00Z'))).toBe(Date.parse('2026-09-22T06:00:00Z'));
  });

  test('after last window on Friday -> Monday 09:00 Beijing', () => {
    // 2026-10-16 is a Friday; the next peak is Monday 2026-10-19 01:00Z.
    expect(nextSwitchAt(at('2026-10-16T11:00:00Z'))).toBe(Date.parse('2026-10-19T01:00:00Z'));
  });

  test('holiday plus weekend -> first peak after Monday', () => {
    // Mid-Autumn 2026-09-25 (Fri) .. 2026-09-27 (Sun); Monday is 09-28.
    expect(nextSwitchAt(at('2026-09-25T02:00:00Z'))).toBe(Date.parse('2026-09-28T01:00:00Z'));
  });
});

describe('helpers', () => {
  test('beijingDateString shifts across the UTC date boundary', () => {
    // 19:00Z is already the next day in Beijing.
    expect(beijingDateString(at('2026-09-24T19:00:00Z'))).toBe('2026-09-25');
  });

  test('findHoliday matches inclusive ranges', () => {
    expect(findHoliday('2026-10-01')?.label).toBe('National Day');
    expect(findHoliday('2026-10-08')).toBeNull();
  });

  test('formatCountdown is compact', () => {
    expect(formatCountdown(2 * 3600_000 + 14 * 60_000)).toBe('2h 14m');
    expect(formatCountdown(14 * 60_000)).toBe('14m');
    expect(formatCountdown(45_000)).toBe('45s');
  });
});

describe('2027 Chinese public holidays', () => {
  test('holiday dates are off-peak all day even inside weekday peak windows', () => {
    const holidayMornings = [
      ['2027-01-01T02:00:00Z', 'New Year\'s Day'], // Friday 10:00 Beijing
      ['2027-02-05T02:00:00Z', 'Spring Festival'], // Friday 10:00 Beijing
      ['2027-06-09T02:00:00Z', 'Dragon Boat Festival'], // Wednesday 10:00 Beijing
      ['2027-09-15T02:00:00Z', 'Mid-Autumn Festival'], // Wednesday 10:00 Beijing
      ['2027-10-01T02:00:00Z', 'National Day'], // Friday 10:00 Beijing
    ] as const;
    for (const [iso, label] of holidayMornings) {
      const state = peakStateAt(at(iso));
      expect(state.peak).toBe(false);
      expect(state.holiday).toBe(label);
      expect(state.reason).toBe(`${label}: off-peak all day`);
    }
  });

  test('a non-holiday weekday inside the window is peak', () => {
    // 2027-01-04 is a Monday; 10:00 Beijing = 02:00Z.
    expect(peakStateAt(at('2027-01-04T02:00:00Z')).peak).toBe(true);
  });

  test('make-up working weekends stay off-peak as weekends', () => {
    for (const iso of ['2027-02-14T02:00:00Z', '2027-05-08T02:00:00Z']) {
      const state = peakStateAt(at(iso));
      expect(state.peak).toBe(false);
      expect(state.reason).toBe('Weekend: off-peak all day');
      expect(state.holiday).toBeNull();
    }
  });

  test('nextSwitchAt skips Spring Festival 2027', () => {
    // 2027-02-05 10:00 Beijing (02:00Z) -> 2027-02-15 09:00 Beijing (01:00Z).
    expect(nextSwitchAt(at('2027-02-05T02:00:00Z'))).toBe(Date.parse('2027-02-15T01:00:00Z'));
  });

  test('nextSwitchAt skips National Day 2027', () => {
    // 2027-09-30 23:00 Beijing (15:00Z) -> 2027-10-08 09:00 Beijing (01:00Z).
    expect(nextSwitchAt(at('2027-09-30T15:00:00Z'))).toBe(Date.parse('2027-10-08T01:00:00Z'));
  });

  test('holiday coverage ends 2027-12-31', () => {
    expect(HOLIDAYS_COVERED_THROUGH).toBe('2027-12-31');
    expect(isHolidayListCovering('2027-12-31')).toBe(true);
    expect(isHolidayListCovering('2028-01-01')).toBe(false);
  });
});

describe('off-peak runs', () => {
  test('offPeakRunAt is null during peak; nextOffPeakRun is the lunch gap', () => {
    // 2027-01-04 (Monday) 10:30 Beijing = 02:30Z.
    const now = at('2027-01-04T02:30:00Z');
    expect(offPeakRunAt(now)).toBeNull();
    expect(nextOffPeakRun(now)).toEqual({
      start: Date.parse('2027-01-04T04:00:00Z'), // 12:00 Beijing
      end: Date.parse('2027-01-04T06:00:00Z'), // 14:00 Beijing
    });
  });

  test('off-peak evening runs until the next weekday morning', () => {
    // 2027-01-04 20:00 Beijing = 12:00Z.
    const now = at('2027-01-04T12:00:00Z');
    const expected = {
      start: Date.parse('2027-01-04T10:00:00Z'), // 18:00 Beijing
      end: Date.parse('2027-01-05T01:00:00Z'), // 09:00 Beijing next day
    };
    expect(offPeakRunAt(now)).toEqual(expected);
    expect(nextOffPeakRun(now)).toEqual(expected);
  });

  test('normal Friday evening run lasts 63h through the weekend', () => {
    // 2027-01-08 is a Friday; 20:00 Beijing = 12:00Z.
    const run = offPeakRunAt(at('2027-01-08T12:00:00Z'));
    expect(run).toEqual({
      start: Date.parse('2027-01-08T10:00:00Z'), // Friday 18:00 Beijing
      end: Date.parse('2027-01-11T01:00:00Z'), // Monday 09:00 Beijing
    });
    expect(run!.end - run!.start).toBe(63 * 3600_000);
  });

  test('Spring Festival run spans 255h from 2027-02-04 18:00 to 2027-02-15 09:00 Beijing', () => {
    // 2027-02-05 10:00 Beijing = 02:00Z.
    const run = offPeakRunAt(at('2027-02-05T02:00:00Z'));
    expect(run).toEqual({
      start: Date.parse('2027-02-04T10:00:00Z'), // 2027-02-04 18:00 Beijing
      end: Date.parse('2027-02-15T01:00:00Z'), // 2027-02-15 09:00 Beijing
    });
    expect(run!.end - run!.start).toBe(255 * 3600_000);
    expect(nextOffPeakRun(at('2027-02-05T02:00:00Z'))).toEqual(run);
  });
});

describe('peakSegmentsBetween', () => {
  test('clips peak segments to a rolling 24h window starting mid-peak', () => {
    // Window: 2027-01-04 10:00 Beijing (02:00Z) .. 2027-01-05 10:00 Beijing (02:00Z).
    const segments = peakSegmentsBetween(
      Date.parse('2027-01-04T02:00:00Z'),
      Date.parse('2027-01-05T02:00:00Z'),
    );
    expect(segments).toEqual([
      { start: Date.parse('2027-01-04T02:00:00Z'), end: Date.parse('2027-01-04T04:00:00Z') },
      { start: Date.parse('2027-01-04T06:00:00Z'), end: Date.parse('2027-01-04T10:00:00Z') },
      { start: Date.parse('2027-01-05T01:00:00Z'), end: Date.parse('2027-01-05T02:00:00Z') },
    ]);
  });
});
