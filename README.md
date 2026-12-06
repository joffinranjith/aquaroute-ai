# AquaRoute AI

**Hyperlocal Micro-Weather & Urban Flood-Resilient Dynamic Commute & Emergency Dispatch Engine**

AquaRoute AI is a dark command-center web application that fuses live micro-weather telemetry with a hydrological road-hazard model and a hazard-aware routing engine. It shows — on one screen — which corridors of an Indian metro are about to flood, how deep the water will get, which vehicles will stall, which route a 108 ambulance should actually take, and which three choke points the municipal corporation must send dewatering pumps to first.

Built for **Buildathon 1.0**.

---

## Problem Statement

Every monsoon, Indian metros lose hours — and sometimes lives — to urban flooding:

- **Standard GPS apps are hydrologically blind.** They optimize for distance and historical traffic, routing ambulances straight into sunken railway underpasses that turn into 40 cm-deep rivers during a cloudburst.
- **Flood response is reactive.** Municipal dewatering pumps are dispatched by phone calls after complaints pile up, not ranked by water depth × congestion exposure.
- **Commuters have no vehicle-specific guidance.** A two-wheeler stalls at 11 cm of water; a rescue truck wades through 45 cm. No navigation product today models that difference.

AquaRoute AI answers all three: it computes **per-segment estimated water depth in centimeters**, routes **around** flooding for a specific vehicle profile, and generates a **ranked municipal pump-dispatch queue** — updated in real time as rainfall intensity changes.

---

## System Architecture

```
┌────────────────────────────── PRESENTATION (src/components) ──────────────────────────────┐
│  HeaderBar          TelemetryControlBar       UrbanNetworkMap                             │
│  city tabs, demo    4 live KPI cards +        SVG geospatial network, hazard-colored      │
│  scenario, status   cloudburst slider         segments, animated route overlays, hover    │
│  pill               (0–100 mm/hr)             inspection, legend, zoom                    │
│                                                                                           │
│  RouteComparisonPanel                     CivicDispatchAndCharts                          │
│  origin/destination/vehicle, dual route   6-hr rainfall vs hazard recharts chart, ranked  │
│  cards, safety-advantage badge,           pump dispatch queue, JSON/CSV incident export   │
│  turn-by-turn corridor steps                                                              │
└───────────────────────────────────────────────┬───────────────────────────────────────────┘
                                                │ React state + useMemo (all recomputation
                                                │ is derived, deterministic, <50 ms)
┌───────────────────────────────────────────────▼───────────────────────────────────────────┐
│  DECISION ENGINE (src/engine)                                                             │
│                                                                                           │
│  telemetryService ──► Open-Meteo Forecast API  (hourly temp/rain/wind, CORS, no key)      │
│        │              Open-Meteo Air-Quality API (pm2_5, US AQI, CORS, no key)             │
│        │   • 5-minute TTL cache • 4 s AbortController timeout                             │
│        │   • CALIBRATED_FALLBACK: per-city climatological baselines if offline            │
│        ▼                                                                                  │
│  hydroRiskEngine ──► Water depth (cm) per segment = f(rain, saturation, vulnerability,    │
│        │                                drainage) → Hydro-Mobility Hazard Index (0–100)   │
│        │              → risk tier, vehicle impasse flag, stall probability                │
│        ▼                                                                                  │
│  safeRouter ──► Dijkstra #1: fastest route (distance + traffic only — "blind GPS")         │
│        │        Dijkstra #2 (two-phase): bottleneck-minimize peak segment hazard,          │
│        │        then minimize travel + quadratic hazard penalty + wading hard constraint  │
│        ▼                                                                                  │
│  civicCopilot ──► Ranked pump-dispatch orders (LPM, P1–P3, clearance ETA)                  │
│                   Advisory banner • JSON / CSV incident report export                     │
│                                                                                           │
│  citiesData ──► 4 cities × 12 nodes × 18 bidirectional real-corridor segments             │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

### Data flow per interaction

1. **Live mode** — `telemetryService.getTelemetry()` fetches both Open-Meteo endpoints (cached 5 min). The `SIMULATION_OVERRIDE` snapshot replaces rainfall when the cloudburst slider is engaged.
2. Every rainfall change (slider tick, preset, demo button) recomputes the **full hazard map** → **both routes** → **dispatch queue** → **forecast chart** synchronously via memoized derivations. No round-trips, no loading spinners.
3. All metrics shown (water depth cm, hazard 0–100, stall %, ETA, detour delta, risk-reduction %) come from the same engine the tests assert against.

---

## The Hydro-Mobility Hazard Index

### Step 1 — Estimated water depth (cm) per road segment

```
depth_cm = R × (1 − D × (1 − 0.35·S)) × V × 0.8
```

| Symbol | Meaning | Range / values |
|---|---|---|
| `R` | Rainfall intensity (mm/hr) — live or simulated | 0–100 |
| `D` | Drainage capacity factor | POOR 0.25 · MODERATE 0.45 · GOOD 0.65 · EXCELLENT 0.85 |
| `S` | Antecedent saturation = `0.15 + 0.5·(RH/100) + 0.3·(Σ antecedent rain/60) + 0.2·(R/80)` | 0–1 |
| `V` | Elevation / underpass vulnerability | 0.1 elevated flyover → 0.95 sunken railway underpass |

### Step 2 — Composite hazard score (0–100), vehicle-sensitized

```
raw = 72 × (1 − e^(−depth_cm / 16))      // non-linear water-depth term (dominant)
    + 16 × min(1, R / 80)                // rainfall intensity term
    + 12 × traffic_index                 // baseline congestion term
    + 6  × clamp((US_AQI − 100)/200)     // air-quality exposure term (underpass-weighted)

score = min(100, raw × vehicle_sensitivity)
```

Vehicle sensitivity: Ambulance 1.15 · Sedan/EV 1.20 · Two-wheeler 1.30 · Logistics van 0.85.

### Step 3 — Risk tiers, impasse and stall probability

- **Tier:** `<25 LOW` · `<50 MODERATE` · `<75 HIGH` · `≥75 CRITICAL`
- **Impasse:** `depth_cm > vehicle.maxSafeWadingCm` → segment removed from the safe-corridor graph
- **Stall %:** `0` below half the wading limit, then `min(99, 100·((depth/limit − 0.5)/1.5)^1.3)`

Safe-wading limits: **108 Ambulance 25 cm · Sedan/EV 15 cm · Two-wheeler 10 cm · Logistics/Rescue truck 45 cm**.

### Safe-corridor routing objective (two-phase lexicographic Dijkstra)

1. **Phase 1 (bottleneck):** minimize the *worst* segment hazard along the path — guarantees the safe corridor's peak hazard is provably ≤ the fastest route's peak.
2. **Phase 2 (cost):** among peak-optimal paths, minimize
   `travel_min × (1 + (score/25)²) + 120 × max(0, depth − wadingLimit) + 0.6 × stall%`,
   with fully impassable segments excluded first (re-included with heavy penalties only if no dry path exists — the "all routes flood" fallback).

The **Standard Fastest Route** is plain Dijkstra on `distance × (1 + 1.6·traffic)` — deliberately blind to weather, exactly like consumer GPS.

---

## Tech Stack

| Layer | Choice |
|---|---|
| UI | React 19 + TypeScript (strict) + Vite 7 |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`), custom dark command-center theme |
| Charts | Recharts (ComposedChart: rainfall area + hazard line) |
| Icons | lucide-react |
| Map | Custom high-precision SVG renderer (lat/lon → linear projection, animated route flow, pulse markers) |
| Routing | From-scratch Dijkstra (+ bottleneck variant), no graph libraries |
| Weather | Open-Meteo Forecast + Air-Quality APIs — free, CORS-enabled, zero API keys |
| Testing | Vitest + @testing-library/react + jsdom (29 tests) |
| Lint | ESLint 9 flat config + typescript-eslint |

---

## Local Setup & Testing

```bash
npm install          # install dependencies
npm run dev          # start dev server → http://localhost:5173
npm run typecheck    # strict TS check, 0 errors
npm test             # vitest run — 29/29 tests pass
npm run build        # production bundle (tsc + vite build)
npm run preview      # serve the production build → http://localhost:4173
```

**Zero mandatory API keys.** The app runs immediately; live Open-Meteo telemetry loads automatically, and if the network is offline or rate-limited the app switches to clearly-labelled calibrated fallback telemetry (see the amber status pill).

---

## Deployment

### Netlify

1. Push the repo to GitHub/GitLab.
2. Netlify → *Add new site* → *Import an existing project*.
3. Build command: `npm run build` · Publish directory: `dist`.
4. Deploy. (SPA with no client routing → no redirect rules needed.)

### Vercel

```bash
npm i -g vercel
vercel            # framework preset: Vite · build: npm run build · output: dist
vercel --prod
```

Both platforms serve the static `dist/` bundle; Open-Meteo is called directly from the browser (CORS-enabled), so no serverless functions or proxy are required.

---

## Project Layout

```
├── index.html
├── package.json · tsconfig.json · vite.config.ts · vitest.config.ts · eslint.config.js
├── README.md · PITCH_AND_DEMO.md
└── src/
    ├── main.tsx · App.tsx · index.css        # theme tokens, animations
    ├── engine/
    │   ├── citiesData.ts                     # 4 cities, 12 nodes + 18 segments each
    │   ├── telemetryService.ts               # Open-Meteo fetch, cache, fallback, simulation
    │   ├── hydroRiskEngine.ts                # depth model, hazard index, vehicle profiles
    │   ├── safeRouter.ts                     # Dijkstra ×2, route telemetry, comparison
    │   └── civicCopilot.ts                   # dispatch queue, advisory, JSON/CSV export
    ├── components/
    │   ├── HeaderBar.tsx · TelemetryControlBar.tsx
    │   ├── UrbanNetworkMap.tsx · RouteComparisonPanel.tsx
    │   ├── CivicDispatchAndCharts.tsx · uiConstants.ts
    └── __tests__/                            # 29 tests: engine + full App interactions
```

---

## Verification Status

- `npx tsc --noEmit` → **0 errors** (strict mode)
- `npx vitest run` → **29/29 passing** (hazard monotonicity, wading enforcement, connectivity across all 4 cities, safe-≤-fastest peak hazard under cloudburst, origin = destination, full App interactions, offline fallback)
- `npm run build` → clean production bundle, 0 errors
- Dev server → HTTP 200, clean compile
