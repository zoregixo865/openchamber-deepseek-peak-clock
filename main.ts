import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';

import {
  formatCountdown,
  nextOffPeakRun,
  nextSwitchAt,
  offPeakRunAt,
  peakSegmentsBetween,
  peakStateAt,
  type PeakState,
} from './peak.ts';

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root');
if (!root) throw new Error('Missing #root');

const style = document.createElement('style');
style.textContent = `
  .dc { display: flex; flex-direction: column; gap: 7px; color: var(--surface-foreground, var(--oc-fg, inherit)); }
  .dc-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .dc-badge { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; padding: 1px 7px; border-radius: 9999px; font-size: 11px; font-weight: 700; letter-spacing: .04em; }
  .dc-badge[data-tone="peak"] { color: var(--error-text, var(--oc-error-text, inherit)); background: color-mix(in srgb, var(--status-error, var(--oc-error, #ef4444)) 16%, transparent); }
  .dc-badge[data-tone="off"] { color: var(--success-text, var(--oc-success-text, inherit)); background: color-mix(in srgb, var(--status-success, var(--oc-success, #10b981)) 16%, transparent); }
  .dc-dot { width: 6px; height: 6px; border-radius: 9999px; background: currentColor; }
  .dc-switch { min-width: 0; font-size: 0.8125rem; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dc-switch b { color: var(--surface-foreground, var(--oc-fg, inherit)); font-weight: 600; }
  .dc-arrow { opacity: .6; }
  .dc-reason { font-size: 0.75rem; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dc-plan { font-size: 0.75rem; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dc-band { position: relative; height: 14px; border-radius: 4px; background: color-mix(in srgb, var(--surface-foreground, var(--oc-fg, currentColor)) 10%, transparent); overflow: hidden; }
  .dc-seg { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--status-error, var(--oc-error, #ef4444)) 52%, transparent); }
  .dc-now { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--surface-foreground, var(--oc-fg, currentColor)); }
  .dc-axis { display: flex; justify-content: space-between; min-height: 12px; font-size: 10px; line-height: 1.2; font-variant-numeric: tabular-nums; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); opacity: .8; }
  .dc-axis-next { display: block; position: relative; }
  .dc-axis-tick { position: absolute; top: 0; white-space: nowrap; transform: translateX(-50%); }
  .dc-foot { display: flex; flex-direction: column; gap: 5px; font-size: 10px; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); }
  .dc-foot-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; white-space: nowrap; overflow: hidden; }
  .dc-tz { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .dc-windows { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .dc-toggle { display: inline-flex; flex: 0 0 auto; padding: 1px; border-radius: 5px; background: color-mix(in srgb, var(--surface-foreground, var(--oc-fg, currentColor)) 9%, transparent); }
  .dc-toggle-btn { appearance: none; border: 0; margin: 0; padding: 1px 6px; border-radius: 4px; background: transparent; color: var(--surface-muted-foreground, var(--oc-muted, inherit)); font: inherit; font-size: 10px; line-height: 1.35; cursor: pointer; }
  .dc-toggle-btn[aria-pressed="true"] { background: color-mix(in srgb, var(--surface-foreground, var(--oc-fg, currentColor)) 16%, transparent); color: var(--surface-foreground, var(--oc-fg, inherit)); font-weight: 600; }
  .dc-toggle-btn:focus-visible { outline: 2px solid color-mix(in srgb, var(--primary, var(--oc-primary, #3b82f6)) 55%, transparent); outline-offset: 1px; }
`;
document.head.append(style);

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const badge = el('span', 'dc-badge');
const badgeDot = el('span', 'dc-dot');
const badgeText = el('span', 'dc-badge-text');
badge.append(badgeDot, badgeText);

const switchText = el('span', 'dc-switch');
const reasonText = el('div', 'dc-reason');
const planText = el('div', 'dc-plan');
const band = el('div', 'dc-band');
const nowMarker = el('div', 'dc-now');
const axis = el('div', 'dc-axis');
const tzText = el('span', 'dc-tz');
const windowsText = el('span', 'dc-windows');

const toggle = el('div', 'dc-toggle');
toggle.setAttribute('role', 'group');
toggle.setAttribute('aria-label', 'Band range');
const todayButton = el('button', 'dc-toggle-btn', 'Today');
const next24Button = el('button', 'dc-toggle-btn', 'Next 24h');
todayButton.type = 'button';
next24Button.type = 'button';
toggle.append(todayButton, next24Button);

const footTop = el('div', 'dc-foot-row');
footTop.append(tzText, toggle);
const footBottom = el('div', 'dc-foot-row');
footBottom.append(windowsText);
const foot = el('div', 'dc-foot');
foot.append(footTop, footBottom);

const container = el('div', 'dc');
container.append(
  (() => {
    const head = el('div', 'dc-head');
    head.append(badge, switchText);
    return head;
  })(),
  reasonText,
  planText,
  band,
  axis,
  foot,
);
band.append(nowMarker);
root.append(container);

const timeZone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time';
  } catch {
    return 'local time';
  }
})();

const clockFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const isSameLocalDay = (a: Date, b: Date): boolean => (
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
);

const formatSwitchTime = (timestamp: number, now: Date): string => {
  const date = new Date(timestamp);
  return isSameLocalDay(date, now) ? clockFormat.format(date) : dayFormat.format(date);
};

const formatWallMinutes = (minutes: number): string => {
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return clockFormat.format(date);
};

/** Keep countdowns compact in the planning line ("2h", "2d 15h"). */
const formatDuration = (milliseconds: number): string => (
  formatCountdown(milliseconds).replace(/ 0m$/, '').replace(/ 0h$/, '')
);

type BandMode = 'today' | 'next24';
type Segment = { start: number; end: number };

let bandMode: BandMode = 'next24';

let cachedSegmentsKey = '';
let cachedSegmentsMidnight = 0;
let cachedSegments: Segment[] = [];

/** Peak segments for the viewer's current local calendar day, as epoch ms. */
const localDaySegments = (now: Date): { midnight: number; segments: Segment[] } => {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
  const key = `${midnight}|${timeZone}`;
  if (key === cachedSegmentsKey) return { midnight: cachedSegmentsMidnight, segments: cachedSegments };
  const segments = peakSegmentsBetween(midnight, midnight + DAY_MS);
  cachedSegmentsKey = key;
  cachedSegmentsMidnight = midnight;
  cachedSegments = segments;
  return { midnight, segments };
};

const paintSegments = (segments: Segment[], windowStart: number, windowEnd: number): void => {
  for (const node of band.querySelectorAll('.dc-seg')) node.remove();
  const span = windowEnd - windowStart;
  if (!(span > 0)) return;
  for (const segment of segments) {
    const start = Math.max(segment.start, windowStart);
    const end = Math.min(segment.end, windowEnd);
    if (!(end > start)) continue;
    const node = el('div', 'dc-seg');
    node.style.left = `${((start - windowStart) / span) * 100}%`;
    node.style.width = `${((end - start) / span) * 100}%`;
    band.insertBefore(node, nowMarker);
  }
};

const paintAxisToday = (): void => {
  axis.className = 'dc-axis';
  axis.replaceChildren(...['00', '06', '12', '18', '24'].map((hour) => el('span', '', hour)));
};

/** Local 6-hour clock boundaries strictly inside `(startMs, endMs)`. */
const localSixHourBoundaries = (startMs: number, endMs: number): number[] => {
  const boundaries: number[] = [];
  const start = new Date(startMs);
  const base = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1, 0, 0, 0, 0);
  for (let dayOffset = 0; dayOffset < 4; dayOffset += 1) {
    for (const hour of [0, 6, 12, 18]) {
      const boundary = new Date(
        base.getFullYear(),
        base.getMonth(),
        base.getDate() + dayOffset,
        hour,
        0,
        0,
        0,
      ).getTime();
      if (boundary > startMs && boundary < endMs) boundaries.push(boundary);
    }
  }
  return boundaries.sort((a, b) => a - b);
};

const paintAxisNext = (windowStart: number, windowEnd: number): void => {
  axis.className = 'dc-axis dc-axis-next';
  const span = windowEnd - windowStart;
  if (!(span > 0)) {
    axis.replaceChildren();
    return;
  }
  const ticks = localSixHourBoundaries(windowStart, windowEnd).map((boundary) => {
    const fraction = (boundary - windowStart) / span;
    const node = el('span', 'dc-axis-tick', clockFormat.format(new Date(boundary)));
    node.style.left = `${fraction * 100}%`;
    if (fraction < 0.08) node.style.transform = 'translateX(0)';
    else if (fraction > 0.92) node.style.transform = 'translateX(-100%)';
    else node.style.transform = 'translateX(-50%)';
    return node;
  });
  axis.replaceChildren(...ticks);
};

const paintBadge = (state: PeakState): void => {
  badge.dataset.tone = state.peak ? 'peak' : 'off';
  badgeText.textContent = state.peak ? 'PEAK' : 'OFF-PEAK';
  badge.title = state.reason;
};

const paintPlanning = (state: PeakState, now: Date): void => {
  if (state.peak) {
    const run = nextOffPeakRun(now);
    planText.textContent = run
      ? `Next off-peak ${formatSwitchTime(run.start, now)} → ${formatSwitchTime(run.end, now)} · ${formatDuration(run.end - run.start)}`
      : '';
  } else {
    const run = offPeakRunAt(now);
    planText.textContent = run
      ? `Off-peak until ${formatSwitchTime(run.end, now)} · ${formatDuration(run.end - now.getTime())} left`
      : '';
  }
};

const paintToggle = (): void => {
  todayButton.setAttribute('aria-pressed', String(bandMode === 'today'));
  next24Button.setAttribute('aria-pressed', String(bandMode === 'next24'));
};

todayButton.addEventListener('click', () => {
  if (bandMode === 'today') return;
  bandMode = 'today';
  update();
});
next24Button.addEventListener('click', () => {
  if (bandMode === 'next24') return;
  bandMode = 'next24';
  update();
});

const update = (): void => {
  const now = new Date();
  const state = peakStateAt(now);
  paintBadge(state);
  reasonText.textContent = state.reason;
  paintPlanning(state, now);
  paintToggle();

  const switchAt = nextSwitchAt(now);
  if (switchAt === null) {
    switchText.textContent = '';
  } else {
    switchText.replaceChildren(
      document.createTextNode(state.peak ? 'Off-peak in ' : 'Peak in '),
      Object.assign(el('b', ''), { textContent: formatCountdown(switchAt - now.getTime()) }),
      Object.assign(el('span', 'dc-arrow'), { textContent: ' → ' }),
      document.createTextNode(formatSwitchTime(switchAt, now)),
    );
  }

  const local = localDaySegments(now);
  if (bandMode === 'today') {
    const minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    nowMarker.style.left = `${(minutes / 1440) * 100}%`;
    paintAxisToday();
    paintSegments(local.segments, local.midnight, local.midnight + DAY_MS);
  } else {
    const windowStart = now.getTime();
    const windowEnd = windowStart + DAY_MS;
    nowMarker.style.left = '0%';
    paintAxisNext(windowStart, windowEnd);
    paintSegments(peakSegmentsBetween(windowStart, windowEnd), windowStart, windowEnd);
  }

  windowsText.textContent = local.segments.length > 0
    ? `Peak ${local.segments.map((segment) => {
      const startMinutes = Math.round((segment.start - local.midnight) / MINUTE_MS);
      const endMinutes = Math.round((segment.end - local.midnight) / MINUTE_MS);
      return `${formatWallMinutes(startMinutes)}–${formatWallMinutes(endMinutes)}`;
    }).join(', ')}`
    : '';
  tzText.textContent = timeZone;
};

host.onReady((context) => {
  applyHostReady(context, document.documentElement);
  update();
});

let reportedHeight = -1;
new ResizeObserver(() => {
  const height = Math.ceil(container.getBoundingClientRect().height) + 6;
  if (height === reportedHeight) return;
  reportedHeight = height;
  void host.setHeight(height).catch(() => undefined);
}).observe(container);

paintToggle();
update();
setInterval(update, 1000);
