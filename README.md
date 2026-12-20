<p align="center">
  <img src="banner.svg" alt="DeepSeek Clock — peak and off-peak billing for OpenChamber" width="900" />
</p>

<p align="center">
  <img src="https://img.shields.io/static/v1?label=OpenChamber&message=%E2%89%A5%202.0.1&color=205EA6&style=flat-square" alt="OpenChamber >= 2.0.1" />
  <img src="https://img.shields.io/static/v1?label=permissions&message=none&color=10b981&style=flat-square" alt="No permissions" />
  <img src="https://img.shields.io/static/v1?label=network&message=none&color=8B7EC8&style=flat-square" alt="No network access" />
  <img src="https://img.shields.io/github/stars/zoregixo865/openchamber-deepseek-peak-clock?style=flat-square&color=205EA6&label=stars" alt="Stars" />
  <img src="https://img.shields.io/github/last-commit/zoregixo865/openchamber-deepseek-peak-clock?style=flat-square&color=8B7EC8&label=last%20commit" alt="Last commit" />
</p>

<h1 align="center">DeepSeek Clock</h1>

<p align="center">
  <b>See whether DeepSeek bills you at peak or off-peak right now — and exactly when that changes.</b><br/>
  A tiny OpenChamber extension that drops a live billing clock into the chat's <b>Work Status</b> panel.
</p>

---

## ⚡ What it shows

A single section in the right sidebar, next to **Usage**:

<p align="center">
  <img src="demo.svg" alt="Animated: the now marker moves through the day and the section flips between OFF-PEAK and PEAK" width="620" />
</p>

- **`PEAK` / `OFF-PEAK` badge** — the period you are paying right now.
- **Countdown to the next switch** — `Peak in 6h 41m → Mon 09:00`.
- **Why** — `Inside a weekday peak window`, `Weekend: off-peak all day`, or `Mid-Autumn Festival: off-peak all day`.
- **Planning line** — the current or nearest off-peak window and how long it runs: `Off-peak until 09:00 · 9h 20m left`, or while peak, `Next off-peak 12:00 → 14:00 · 2h`.
- **A 24-hour band** — peak windows painted red and a marker for now, with a **`Today` / `Next 24h`** toggle (default **`Next 24h`**) for your local calendar day or a rolling 24-hour window. The rolling view labels local 6-hour clock boundaries on its axis; the choice is kept in memory and resets when the panel is reopened.
- **Your time zone** and the local times of both peak windows.

It ticks every second, so the countdown is always live.

## 🧠 Why it exists

DeepSeek bills the same tokens at **two rates**, and **peak costs 2× the off-peak rate**. Off-peak hours are the ordinary price; peak hours double it. If you plan spend — or just want a long agent run to cost less — the hour you send it matters:

| Rate | Cost |
| --- | --- |
| **Off-peak** | base rate |
| **Peak** | **2× the off-peak rate** |

This extension makes that hour visible, so you can decide *when* to run a long agent task instead of guessing.

## 🕒 The schedule

DeepSeek publishes the schedule for a Chinese working day:

| | UTC | Beijing (UTC+8) |
| --- | --- | --- |
| **Peak window 1** | `01:00 – 04:00` | `09:00 – 12:00` |
| **Peak window 2** | `06:00 – 10:00` | `14:00 – 18:00` |
| **Off-peak** | everything else | everything else |

- Peak applies **Monday–Friday only**.
- **Weekends** are off-peak all day.
- **Chinese public holidays** are off-peak all day, too.

> Source of truth: [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing). Prices change; this clock reflects the published *hours*.

## 🖥️ Install

**Requires OpenChamber 2.0.1 or newer.** That release added `contributes.statusSection`, the slot this extension uses. Update first if you are on an older build.

Then open **Settings → Extensions** and add one of:

| Source | How |
| --- | --- |
| **Git URL** | Paste `https://github.com/zoregixo865/openchamber-deepseek-peak-clock` (supports updates) |
| **ZIP** | Download the repo as a ZIP and pick it |
| **Folder** | Point at a local checkout (handy while developing) |

That's it — **no permission dialog**. The extension asks for nothing: it has no network access, no files, no prompts. It only draws its own section.

Once added, **DeepSeek peak hours** appears in the chat's **Work Status** panel, next to **Usage**. Open the sections dialog there to reorder or hide it.

<details>
<summary>Manual install via the API</summary>

If you cannot use the UI, `POST /api/guests` with `{ "path": "/absolute/path/to/deepseek-clock" }` on your OpenChamber server installs it the same way.

</details>

## 🔍 How it decides

The whole schedule is evaluated in **Beijing time (UTC+8, no DST)**, because that is how DeepSeek defines its working day. A moment is *peak* when all of these hold:

1. The Beijing weekday is **Monday–Friday**, **and**
2. The Beijing date is **not** a Chinese public holiday, **and**
3. The Beijing time falls in `09:00–12:00` or `14:00–18:00`.

Everything else is off-peak. The **next switch** is found by walking the Beijing `09:00`, `12:00`, `14:00`, and `18:00` boundaries forward from now to the first instant where that answer flips — which naturally skips nights, weekends, and even the nine-day Spring Festival.

## 🌍 Time zones

The clock renders the *result* in the time zone of the machine viewing the panel (your browser's zone), and shows the zone name so there is no ambiguity. A remote OpenChamber server does not change what you see: you always get **your** wall clock.

## 🎌 Holidays

Chinese public holidays for **2026** and **2027** live in [`holidays.ts`](holidays.ts) (`CN_HOLIDAYS_BY_YEAR`), as inclusive Beijing calendar dates:

| Holiday | 2026 | 2027 |
| --- | --- | --- |
| New Year's Day | `01-01 .. 01-03` | `01-01 .. 01-03` |
| Spring Festival | `02-15 .. 02-23` | `02-05 .. 02-13` |
| Qingming Festival | `04-04 .. 04-06` | `04-03 .. 04-05` |
| Labour Day | `05-01 .. 05-05` | `05-01 .. 05-05` |
| Dragon Boat Festival | `06-19 .. 06-21` | `06-09` |
| Mid-Autumn Festival | `09-25 .. 09-27` | `09-15` |
| National Day | `10-01 .. 10-07` | `10-01 .. 10-07` |

Each range is stored as a `{ label, from, to }` entry, for example `{ label: 'Spring Festival', from: '2027-02-05', to: '2027-02-13' }`.

The 2027 arrangement comes from the State Council notice 国办发明电〔2026〕10号, published 2026-11-05: <https://www.gov.cn/zhengce/content/202611/content_7085101.htm>.

The holiday list currently covers **2026-01-01 through 2027-12-31** (`HOLIDAYS_COVERED_THROUGH`). A holiday that falls on a working day is billed at off-peak rates for the whole day, which is why the list matters.

> Announced make-up working weekends stay **off-peak**: DeepSeek treats weekends as off-peak all day, so they are deliberately not counted as peak working days here.

The State Council publishes the next year's arrangement in November, so this list needs a yearly refresh:

1. Add the next year's `CN_HOLIDAYS_<year>` block to `CN_HOLIDAYS_BY_YEAR` in `holidays.ts`.
2. Extend `HOLIDAYS_COVERED_THROUGH` to the new year's `12-31`.
3. Update the mock dates (and this table) if they display a year-specific day.

DeepSeek's peak rate is **2× the off-peak rate**; off-peak is the base rate.

## 🛠️ Development

```sh
bun add @openchamber/sdk@2.0.1             # dev dependency, not shipped
bun test peak.test.ts                      # schedule logic, 24 cases
bunx openchamber-guest-bundle main.ts main.js  # build the runtime bundle
```

- `bun run test` / `bun run build` are wired as scripts.
- `preview.html` is a standalone dark-theme preview of the panel with mock tokens — open it directly, no host needed.
- Install the folder from **Settings → Extensions** while developing; reload the panel after a rebuild.

## 📁 Layout

```
deepseek-clock/
├── package.json      # OpenChamber manifest under "openchamber"
├── holidays.ts       # Chinese public holiday arrangements (2026–2027)
├── peak.ts           # pure schedule logic (Beijing math, next switch, off-peak runs)
├── peak.test.ts      # unit tests
├── main.ts           # panel rendering, ticks every second
├── main.js           # built IIFE bundle (committed)
├── index.html        # mount point
├── preview.html      # standalone preview
├── banner.svg        # README artwork
├── panel.svg         # static panel mock
├── demo.svg          # animated panel demo
├── CHANGELOG.md
├── LICENSE
└── README.md
```

OpenChamber serves `index.html` + `main.js` as-is; there is no build step at install time and no `node_modules` in the shipped package.

## 🚀 Releasing an update

1. Bump `version` in `package.json` (semver).
2. Rebuild: `bunx openchamber-guest-bundle main.ts main.js`.
3. Commit the **built** `main.js` together with the source, then push.
4. Users who installed from the Git URL see **Update available** in **Settings → Extensions**.

Folder and ZIP installs do not auto-update — replace them by hand.

## ⚠️ Disclaimer

Unofficial and not affiliated with DeepSeek or OpenChamber. It is a read-only clock over publicly documented billing hours; it never touches your API key, balance, or account. Billing hours and prices can change — always confirm against the [official pricing page](https://api-docs.deepseek.com/quick_start/pricing).

## 📄 License

[MIT](LICENSE)
