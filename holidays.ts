/**
 * Chinese public holiday arrangements, as inclusive Beijing calendar dates.
 *
 * The State Council publishes the next year's arrangement late in the current
 * year, so add one year block below and update `HOLIDAYS_COVERED_THROUGH` when
 * a new arrangement is published.
 *
 * 2027 arrangement: 国务院办公厅关于2027年部分节假日安排的通知
 * (国办发明电〔2026〕10号), published 2026-11-05:
 * https://www.gov.cn/zhengce/content/202611/content_7085101.htm
 *
 * Make-up working days announced with the arrangement that fall on a weekend
 * stay off-peak here: DeepSeek's rule says weekends are off-peak all day, so
 * they are deliberately not treated as working days/peak days.
 */

export type HolidayRange = {
  label: string;
  /** First Beijing calendar date of the holiday, inclusive (YYYY-MM-DD). */
  from: string;
  /** Last Beijing calendar date of the holiday, inclusive (YYYY-MM-DD). */
  to: string;
};

/** Alias for the holiday range shape used by the schedule helpers. */
export type Holiday = HolidayRange;

/** Chinese public holidays for 2026, as Beijing calendar dates (inclusive). */
export const CN_HOLIDAYS_2026: readonly Holiday[] = [
  { label: "New Year's Day", from: '2026-01-01', to: '2026-01-03' },
  { label: 'Spring Festival', from: '2026-02-15', to: '2026-02-23' },
  { label: 'Qingming Festival', from: '2026-04-04', to: '2026-04-06' },
  { label: 'Labour Day', from: '2026-05-01', to: '2026-05-05' },
  { label: 'Dragon Boat Festival', from: '2026-06-19', to: '2026-06-21' },
  { label: 'Mid-Autumn Festival', from: '2026-09-25', to: '2026-09-27' },
  { label: 'National Day', from: '2026-10-01', to: '2026-10-07' },
];

/** Chinese public holidays for 2027, as Beijing calendar dates (inclusive). */
export const CN_HOLIDAYS_2027: readonly Holiday[] = [
  { label: "New Year's Day", from: '2027-01-01', to: '2027-01-03' },
  { label: 'Spring Festival', from: '2027-02-05', to: '2027-02-13' },
  { label: 'Qingming Festival', from: '2027-04-03', to: '2027-04-05' },
  { label: 'Labour Day', from: '2027-05-01', to: '2027-05-05' },
  { label: 'Dragon Boat Festival', from: '2027-06-09', to: '2027-06-09' },
  { label: 'Mid-Autumn Festival', from: '2027-09-15', to: '2027-09-15' },
  { label: 'National Day', from: '2027-10-01', to: '2027-10-07' },
];

export const CN_HOLIDAYS_BY_YEAR: Readonly<Record<string, readonly Holiday[]>> = {
  2026: CN_HOLIDAYS_2026,
  2027: CN_HOLIDAYS_2027,
};

/** Flattened list of every holiday arrangement currently covered. */
export const CN_HOLIDAYS: readonly Holiday[] = [
  ...CN_HOLIDAYS_2026,
  ...CN_HOLIDAYS_2027,
];

export const HOLIDAYS_COVERED_FROM = '2026-01-01';
export const HOLIDAYS_COVERED_THROUGH = '2027-12-31';

/** Whether `dateString` (YYYY-MM-DD) falls in the covered holiday range. */
export const isHolidayListCovering = (dateString: string): boolean => (
  dateString >= HOLIDAYS_COVERED_FROM && dateString <= HOLIDAYS_COVERED_THROUGH
);
