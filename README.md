# HeatShield — गर्मी से सुरक्षा

A mobile-first, offline-first **Hindi/English PWA** hackathon MVP that gives outdoor gig workers in India (delivery riders first, plus construction and farm workers) **estimated heat risk alerts** and a **self-reported heat-break log** with weekly PDF export.

## Features (MVP)

- **Estimated WBGT & Risk Levels:** Fetches air temperature, relative humidity, wind speed, and solar radiation from [Open-Meteo](https://open-meteo.com/) (no API key). Computes an **estimated** outdoor WBGT and classifies it into `green` / `yellow` / `orange` / `red` using editable thresholds in `src/config/heatThresholds.ts`.
- **Job-Based Work–Rest Guide:** Editable work/rest minutes for `rider`, `construction`, and `farming` × all 4 risk levels in `src/config/workRestRules.ts`.
- **One-Tap & Voice Heat-Break Log:**
  - Large **"I'm resting" / "मैं आराम कर रहा हूँ"** button → persists active break in IndexedDB (`idb`) so reloading offline keeps the timer alive → **"Back to work" / "काम पर वापस"** saves duration, heat level, weather age, job type, and entry source.
  - **Voice bonus** (`Web Speech API`, `hi-IN` / `en-IN`) recognizes both start and end phrases, handles saying "resting" while already resting cleanly, and gracefully falls back to the big button offline or on unsupported browsers.
- **Offline-First Storage & Mock Sync:** Writes breaks to IndexedDB with a **pending sync** badge. Syncs idempotently to `POST /api/logs` on the local mock server when online (only if the rider opts in). Handles late GPS fixes by updating the saved break and re-queuing it to sync.
- **Weekly PDF Report (`jsPDF`):** Last 7 days summary with job type, estimated WBGT & risk level, weather reading age, break times & durations, DEMO badge if applicable, and honesty disclaimer. Hindi PDF pages are rendered via high-DPI HTML5 Canvas so Devanagari conjuncts and matras shape cleanly completely offline.
- **Demo Mode:** **"Simulate red alert"** toggle in Settings (clearly labeled **DEMO** on Home, active break, logs, and PDF).
- **Disabled Future Work Placeholders:** Non-interactive cards for earnings-loss record, emergency button (112/108), water & shade reports, WhatsApp/SMS voice alerts, mock platform Heat Emergency API, city dashboard, smartwatch heart rate, and symptom check-in.

## Setup & Running Locally

```bash
npm install
```

Start the in-memory mock sync server (port `3001`):

```bash
npm run server
```

In a second terminal, build and preview the PWA (port `4173`, proxies `/api` to `localhost:3001`):

```bash
npm run build
npm run preview
```

Open `http://localhost:4173`. Inspect synced records anytime at `http://localhost:3001/api/logs` (or `http://localhost:4173/api/logs`).

To regenerate PWA PNG icons (already committed under `public/icons/`):

```bash
node scripts/generate-icons.mjs
```

## Demo Flow

1. Open **Settings** → turn ON **Simulate red alert** (Home shows Red Alert with `DEMO` banner).
2. Turn ON **Send my logs to server** (privacy default is OFF).
3. Switch browser/DevTools to **Offline**.
4. Tap **I'm resting** (`मैं आराम कर रहा हूँ`).
5. Reload the page while still offline — the active break timer survives.
6. Tap **Back to work** (`काम पर वापस`) — log is saved locally with the **Pending sync** badge.
7. Go back **Online** — the log syncs once to `/api/logs`.
8. Open **Logs** → tap **Download Weekly PDF** (or **Share Report**).

## Editable Config Files

- `src/config/heatThresholds.ts` — WBGT °C thresholds, high-contrast risk colors, stale-weather age limit (`staleAfterMinutes`), default coordinates, and simulated red-alert inputs.
- `src/config/workRestRules.ts` — Work and rest minutes for each `(jobType, riskLevel)` combination.

## Assumptions & Estimated WBGT Formula

- Outdoor WBGT is approximated as:
  `WBGT_est = 0.7 * Tw + 0.2 * Tg + 0.1 * Ta`
  where `Tw` uses the Stull (2011) wet-bulb empirical approximation and `Tg` is a simplified solar-radiation and wind adjustment.
- **Unvalidated prototype values:** WBGT estimates, risk thresholds, and work–rest minutes are **not** certified ISO 7243, NIOSH, or NDMA standards.
- Live weather uses New Delhi (`28.6139, 77.2090`) as a default coordinate when no GPS area is supplied; readings older than 30 minutes are flagged as stale/old.
- Location is requested **only once when a break is logged** (never tracked continuously in the background) and is excluded from the PDF unless the rider opts in.

## Privacy & Honest Limits

- **Sharing is OFF by default.** Logs stay strictly on the device in IndexedDB until the rider enables **"Send my logs to server"**.
- **Displayed in the app and on every PDF report:**
  > "This log shows estimated heat conditions and what the rider reported. It does not prove the rider rested or was ill, and platforms are not bound to accept it."
- **Not built — requires independent validation:** Sensor-based correction models (phone/road microclimate bias correction) and individual heat-acclimatization models are **NOT** included in this MVP. Building or deploying them safely would require field measurements and independent validation.

## Known Limitations

- The mock sync server (`server/index.mjs`) stores logs **in memory only**; restarting it clears `/api/logs`.
- Web Speech API voice logging relies on browser support and, in Chrome/Edge, network access to a speech service. The big tap button always works offline.
- Automated `vite-plugin-pwa` service worker testing works reliably on `npm run build && npm run preview`, not in `npm run dev`.
