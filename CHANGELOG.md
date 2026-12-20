# Changelog

All notable changes to this project are documented here. The format loosely
follows [Keep a Changelog](https://keepachangelog.com/), and the project uses
[Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-20

### Added

- Chinese public holidays for 2027.
- Planning line showing the current or nearest off-peak window and its duration
  (`Off-peak until 09:00 · 9h 20m left` / `Next off-peak 12:00 → 14:00 · 2h`).
- `Today` / `Next 24h` band toggle (default `Next 24h`), with local-clock axis
  ticks at 6-hour boundaries in the rolling 24-hour view.
- Holiday data moved to `holidays.ts` (`CN_HOLIDAYS_BY_YEAR`), with coverage
  through `2027-12-31` (`HOLIDAYS_COVERED_THROUGH`).

### Changed

- Next-switch search is now boundary-based: it walks the Beijing 09:00, 12:00,
  14:00, and 18:00 boundaries instead of scanning minute by minute.

## [0.1.0] - 2026-09-25

### Added

- Work Status section with a live `PEAK` / `OFF-PEAK` badge for DeepSeek API billing.
- Countdown and local time of the next switch, plus a short reason
  (weekday peak window / weekend / named Chinese public holiday).
- 24-hour band of the viewer's local day with peak windows and a "now" marker.
- Beijing-time schedule logic: `01:00–04:00` and `06:00–10:00` UTC, Monday–Friday,
  excluding Chinese public holidays; off-peak is everything else.
- Chinese public holiday list for 2026.
- Unit tests for the schedule logic.
