# Pulse — Personal Health & Fitness PWA

[![CI](https://github.com/MithinKarthikeyan/pulse-health-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/MithinKarthikeyan/pulse-health-tracker/actions/workflows/ci.yml)

**Live App:** https://pulse-app-623431294100.asia-southeast1.run.app

Pulse is an installable, offline-capable, mobile-first Progressive Web App (PWA) for tracking daily health: medications & supplements, blood pressure & blood sugar, gym workouts & progressive overload, Indian & global nutrition, hydration, sleep, weight/BMI, and mood.

## Preview

<p align="center">
  <img src="docs/screenshots/signin-mobile.png" alt="Pulse mobile black and green 3D UI" width="280" />
</p>

## Architecture

```mermaid
flowchart LR
  User["Mobile / Desktop PWA (React 19 + Tailwind v4)"] -->|Offline Cache| SW["Service Worker (sw.js)"]
  User -->|Auth & Realtime Sync| FB["Firebase Auth + Cloud Firestore (pulse-db)"]
  User -->|/api/food/*| Express["Express Server (Cloud Run)"]
  Express --> USDA["USDA FoodData Central"]
  Express --> OFF["Open Food Facts"]
  User -->|Local Dataset| INDB["INDB (1,212 Indian Foods & Recipes)"]
```

## Key Engineering Highlights

- **Offline-First PWA**: Service worker caching (`public/sw.js`) + Firestore offline persistence for reliable logging on mobile (iOS Safari & Android Chrome), with live `Saved offline` / `Syncing` indicators and mobile back-swipe history handling.
- **Multi-User Auth & Strict Security Rules**: Email/password authentication with mandatory email verification (`src/components/AuthScreen.tsx`) and strict per-user `ownerId` isolation, foreign-key ownership checks, and field-level schema validation in `firestore.rules`.
- **26-Nutrient Auto-Fill Engine**: Combines the **Indian Nutrient Databank (INDB, 1,212 foods & recipes)**, **USDA FoodData Central**, **Open Food Facts**, and a custom **Home Recipe Builder**. Never guesses `0` for missing nutrients (`"not available"` instead) and tracks ICMR-NIN RDA targets + BP-aware sodium alerts.
- **On-Device 1D Barcode Scanner**: Custom pure-TypeScript GS1 `EAN-13`, `UPC-A`, and `EAN-8` decoder (`src/lib/barcode.ts`) supporting normal and upside-down scans.
- **7-Day / 30-Day / 90-Day Analytics & Doctor PDF**: Custom animated SVG charts (`BarChart`, `LineChart`, `ProgressRing`, `RangeMeter`), Morning/Evening BP split, printable Doctor Visit Report, and CSV/JSON backup & restore.
- **Private Local Assistant & Calendar Export**: On-device query assistant over your own logs (`src/lib/assistant.ts`) and RFC 5545 `.ics` repeating reminder export (`src/lib/reminders.ts`).
- **Accessible & Customizable UI**: Black & green 3D-layered glass UI, animated charts, adjustable text & icon scale (`90%–150%`), light/dark theme toggle, and swipeable date navigation.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Backend / Hosting:** Node.js 22, Express (`server.js`), Google Cloud Run
- **Database & Auth:** Firebase Authentication, Cloud Firestore (`pulse-db`)

## Running Locally

```bash
npm install
npm run build
npm start
```

For development:

```bash
npm run dev
```

Run tests & typecheck:

```bash
npx tsc --noEmit
bun test
```
