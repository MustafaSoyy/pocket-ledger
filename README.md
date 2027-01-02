# Pocket Ledger

[![CI and Pages](https://github.com/MustafaSoyy/pocket-ledger/actions/workflows/publish.yml/badge.svg?branch=main)](https://github.com/MustafaSoyy/pocket-ledger/actions/workflows/publish.yml) · [Live application](https://mustafasoyy.github.io/pocket-ledger/)

[Explore the six-month sample chart](https://mustafasoyy.github.io/pocket-ledger/#demo) · Select a month to compare income, expenses and the change in spending. The example affects only this chart. Your ledger and exports stay separate.

A mobile-first, Turkish-language personal budgeting PWA. Track income and expenses without an account, bank integration, or external API.

## Features
- Monthly income, expense, net cash flow and category breakdown
- Create, edit, delete, search and filter transactions
- Monthly expense limits and overspending indicators
- Local storage, validated JSON backup/restore, spreadsheet-safe CSV export
- Light/dark/system themes, installable manifest, offline app shell

## Run locally
Requires Python 3 and a modern browser. From this directory:

```sh
python -m http.server 8000
```

Open `http://localhost:8000`. To use on a phone, deploy the directory to an HTTPS static host such as GitHub Pages. On Android use the browser's Install/Add to Home Screen command; on iPhone use Safari's Share > Add to Home Screen. Offline use requires a successful first load and service worker installation.

## Tests
Requires Node.js 18 or later. No npm dependencies.

```sh
npm test
node --check app.js
node --check sw.js
```

32 automated tests pass: 18 pure domain tests and 14 integration tests using simulated DOM, local storage, downloads and service-worker APIs. They cover exact money arithmetic, dates, monthly totals, budgets, editing/deleting, filtering, backup validation, CSV escaping, storage failures, icon assets, and offline fallback logic. JavaScript syntax checks and local HTTP serving also passed. A subsequent real Chrome test verified transaction entry, budget calculations, data persistence and offline reload at a mobile-sized viewport. [Passing CI and browser screenshot artifact](https://github.com/MustafaSoyy/pocket-ledger/actions/runs/49837036304). Physical-device installation remains unverified.

## Architecture
`model.js`: pure validation, integer-kuruş accounting, filtering and exports. `app.js`: UI state and persistence. `sw.js`: scoped offline app-shell cache. `manifest.webmanifest`: install configuration. `model.test.js`: automated unit tests.

## Privacy and limitations
Records remain in browser local storage, not a remote database. They are not encrypted by the app. Clearing site data may erase records. Backups contain private financial information; store them securely. This is an informational personal ledger, not a banking product or financial advice service. No native APK or iOS binary is included.

## Manual acceptance checklist
1. Add a 125,50 TL expense and a 2.500 TL income; verify net cash flow is 2.374,50 TL.
2. Set a 1.000 TL monthly limit; verify 874,50 TL remains.
3. Edit/delete a transaction; search by note and switch months.
4. Reload, change theme, export JSON, restore a valid backup, reject malformed backup.
5. Install on Android/iOS over HTTPS, go offline, reopen, and verify persistence.

## How the report works

```mermaid
flowchart TD
  A["Selected month"] --> B["Build up to six calendar keys"]
  C["Validated local transactions"] --> D["Sum integer cents in one pass"]
  B --> D
  D --> E["Monthly totals and record counts"]
  E --> F["Actual report"]
  G["Static example totals"] --> H["Sample report"]
  H --> I["Interactive comparison"]
  F --> I
```

The chart uses a shared scale for income and expense. A dash marks an empty month. An expense comparison appears only when both months have records. Switching to sample mode writes nothing to storage. The mobile [browser check](check_browser.py) exercises this offline.

## Restore checks and reporting

Settings shows the incoming date range, transaction and budget counts, income and expenses before replacing data. Cancel to leave storage unchanged. Export a JSON backup before confirming a replacement. A stale tab checks the stored snapshot before saving and asks for a reload if another tab changed it. This check does not make concurrent writes atomic.

Choose **6 aylık özeti CSV indir** for a six-month summary ending in the selected month. The export uses actual transactions, never the sample chart, and excludes transaction notes.

## Finora
Set a monthly savings target and enter pending subscriptions in the dashboard. The projection uses integer cents and never posts a transaction. Remove paid items from the plan when recording them. Plans stay in separate browser storage outside transaction backups.
