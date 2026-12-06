# AquaRoute AI — Pitch & Demo Kit

Everything you need to win the room at **Buildathon 1.0**: rubric-mapped pitch scripts, an exact click-path, the real numbers the demo produces, and answers to the six hardest judge questions.

**Rubric mapping:** 30% Working Product · 25% Problem Fit · 25% Technical Depth · 20% Presentation & Q&A.

---

## The One-Line Hook

> "Google Maps routes a 108 ambulance into 40 centimeters of standing water. AquaRoute AI knows the water depth on every corridor in centimeters — and reroutes the ambulance, ranks the pumps, and exports the municipal incident report, all in one screen, with zero paid APIs."

---

## 2-Minute Pitch Script

**[0:00–0:20 — Problem, with stakes]**
"Every monsoon, Bengaluru's KR Puram railway underpass turns into a 40 cm-deep river — and consumer GPS apps send 108 ambulances straight into it, because they optimize distance and traffic, not water. India loses hundreds of emergency-response hours every monsoon to hydrologically blind navigation."

**[0:20–0:50 — Live product, part 1]**
*(Click "Load Winning Demo Scenario.")* "This is a live 68 mm/hr cloudburst over Bengaluru. Watch the map: the Silk Board ramp, the Bellandur causeway and the KR Puram underpass just turned crimson — that's an estimated 40.8 cm of standing water on the standard fastest route, an 88% stall probability for an ambulance. The fastest route is impassable."

**[0:50–1:20 — Live product, part 2: the differential]**
"But look at the green corridor — AquaRoute detours via the Domlur and Airport Road elevated strips: peak hazard drops from 100 to 71, max depth from 41 cm to 12.7 — below the ambulance's 25 cm wading limit — stall risk from 88% to effectively zero. The cost: 14 and a half minutes. For a cardiac call, that's the right trade every single time. And it's vehicle-aware: switch to a two-wheeler and the safe corridor changes instantly, because a bike stalls at 10 cm."

**[1:20–1:45 — Technical depth in one breath]**
"Under the hood: real Open-Meteo telemetry — no API keys — feeding a hydrological model that converts rainfall intensity, antecedent soil saturation, underpass vulnerability and drainage capacity into a per-segment water depth in centimeters. A two-phase Dijkstra then provably minimizes the worst segment hazard before optimizing time. Drag the cloudburst slider to 95 mm/hr — the entire network, both routes, and the municipal pump queue recompute in real time, under 50 milliseconds."

**[1:45–2:00 — Close]**
"This is the pump dispatch queue it generates for the city command center — ranked by depth times congestion, with pump capacity in litres per minute and clearance ETAs — exportable as JSON for municipal systems. AquaRoute turns weather data into roads that can't drown people. Thank you."

---

## 5-Minute Pitch Script (adds depth + civic story)

Use the 2-minute script as the spine, then insert:

**After [0:50] — Problem fit, quantified:** "Three users, one engine. For the **108 EMS operator**: wading-safe corridors with zero-stall guarantees. For the **daily commuter**: vehicle-specific advisories — a two-wheeler's safe route is not a car's safe route. For the **municipal corporation**: a ranked, exportable dispatch queue instead of complaint-driven phone calls. Same data, three decisions."

**After [1:20] — Architecture, 30 seconds:** "Four clean modules. `telemetryService`: Open-Meteo forecast + air-quality, 5-minute cache, 4-second timeout, calibrated offline fallback so the demo never dies on venue Wi-Fi. `hydroRiskEngine`: the depth model and hazard index — every formula is in the README. `safeRouter`: dual Dijkstra — one deliberately blind, one two-phase lexicographic. `civicCopilot`: triage, advisory, incident export. 29 automated tests cover monotonicity, wading enforcement, connectivity across all four cities, and the guarantee that the safe corridor's peak hazard never exceeds the blind route's."

**After [1:45] — Scale & deployment story:** "The graph model is trivially extensible — each city is 12 nodes and 18 segments today, but adding a metro means dropping in a JSON-shaped network; the engine, UI and tests are city-agnostic. It deploys as a static bundle to Netlify or Vercel in one command, because all computation is client-side and all APIs are CORS-enabled and keyless. B2G pilot: one city dashboard, zero infrastructure cost."

---

## Exact Live Demo Click-Path

> Run `npm install && npm run dev` → open `http://localhost:5173`. Do a full dry-run 10 minutes before pitching; if venue Wi-Fi is dead, the amber "CALIBRATED FALLBACK TELEMETRY" pill is itself a talking point, not a failure.

| # | Action | What the judges see | Say this |
|---|---|---|---|
| 1 | Land on the app | Bengaluru network, live KPI cards, green "LIVE OPEN-METEO TELEMETRY" pill | "This is real weather, right now, zero API keys." |
| 2 | **Click `Load Winning Demo Scenario`** | Pill flips to red **CLOUDBURST SIMULATION ACTIVE**; vehicle = 108 Ambulance; origin Koramangala → destination Marathahalli; three underpass segments pulse crimson; fastest route dashes amber through flooded causeways; safe corridor glows emerald via flyovers | "68 mm/hr cloudburst. The ambulance's default GPS route just became impassable." |
| 3 | Point at **RouteComparisonPanel** | Fastest: peak hazard 100, 40.8 cm, stall 88.2% · Safe: peak 70.7, 12.7 cm, stall 0.1% · badge: **−29.3% Flood Risk \| +14.5 min Detour \| Zero Hydro-Lock Exposure** | "One hundred to seventy-one peak hazard. Forty-one centimeters to twelve-point-seven." |
| 4 | **Drag the cloudburst slider** slowly 68 → 95 | Crimson pulsing spreads across the map; both KPI cards climb; safe corridor re-routes if needed; pump queue re-ranks | "Watch the whole city recompute in real time — engine round-trip is under 50 ms." |
| 5 | Click preset pill **Clear Sky 0mm** | Network washes green; fastest and safe routes converge; advisory banner: ALL CLEAR | "And back to base line — the same engine, clearing skies." |
| 6 | Set slider back to **Heavy Cloudburst 68mm** (pill) | Demo state restored | |
| 7 | Switch **Vehicle Profile** to *Commuter Two-Wheeler* | More segments flagged IMPASSABLE; safe corridor lengthens; depth bar shows 10 cm limit | "Vehicle-aware routing — a bike's safe route is different." |
| 8 | Switch back to *108 Emergency Ambulance* | | |
| 9 | Hover any crimson segment on the map | Inspection card: water depth, hazard score, tier, traffic index, elevation vulnerability, drainage rating | "Every number on screen is inspectable — click to pin it." |
| 10 | In **Municipal Pump & Barricade Dispatch**, click **Dispatch Crew** on the KR Puram Railway Underpass row, then again | Button cycles PENDING → DISPATCHED → ACTIVE | "The command center workflow: ranked by depth times congestion — 2,900 LPM needed, 34-minute clearance ETA." |
| 11 | Click **Export Incident Report (JSON)** | Browser downloads a full JSON incident report | "This file drops straight into a municipal CAD system." |
| 12 | Click city tab **Chennai** (then optionally Mumbai, Coimbatore) | Madley Subway, Kathipara Flyover, Velachery Bypass appear with city-specific flood behavior | "Four metros pre-loaded — same engine, new graph." |
| 13 | Click **Reset to Live Weather** | Pill returns to green LIVE; slider syncs to real rainfall | "…and back to reality. That's AquaRoute AI." |

**Timing guide:** steps 1–4 in the 2-min pitch; full 13-step path for the 5-min pitch / judge walkthrough.

---

## Real Numbers You Can Quote (captured from the build)

**Bengaluru demo scenario — 108 Ambulance, Koramangala → Marathahalli, 68 mm/hr:**

| Metric | Standard Fastest Route | AquaRoute Safe Corridor |
|---|---|---|
| ETA | 24.0 min | 38.5 min (+14.5) |
| Distance | 7.6 km | 12.7 km |
| Peak hazard score | 100 (CRITICAL) | 70.7 (HIGH) |
| Max water depth | 40.8 cm | 12.7 cm |
| Stall probability | 88.2% | 0.1% |
| Impassable segments | 2 | 0 |

Fastest route steps: Koramangala–Agara Main Rd (82.2) → Sarjapur Road Lake Causeway (100, 40.8 cm) → Bellandur–Marathahalli Lake Rd (99.6, 37.7 cm).
Safe corridor steps: Koramangala–Domlur Intermediate Ring (60.7) → Airport Road Elevated Strip (32.4, 2.0 cm) → ORR Bellandur (70.7) → ORR Marathahalli (62.1).

**Top pump-dispatch orders at 68 mm/hr:** ① KR Puram Railway Underpass — 42.1 cm, 2,900 LPM, P1, ~34 min clearance · ② Silk Board ORR Ramp — 35.5 cm, 2,500 LPM, P2, ~30 min · ③ Sarjapur Road Lake Causeway — 40.8 cm, 2,800 LPM, P3, ~33 min.

---

## Top 6 Tough Judge Questions & Crisp Answers

**1. "You have no sensors in the road. How can you claim centimeter-level water depth?"**
"We don't measure — we model, and we're transparent about it. Depth is a physics-informed estimate from four measurable quantities: rainfall intensity from Open-Meteo radar-grade data, antecedent saturation from humidity and prior hours, the segment's surveyed geometry (sunken underpass vs flyover — municipalities already have this in GIS records), and its drainage rating. Our validation story is the loop: the exportable incident report is exactly what a field crew would confirm or correct, so every dispatch calibrates the vulnerability coefficients per segment. Sensor fusion — traffic-cam vision, IoT gauges — slots into the same `SegmentHazard` interface without touching the router."

**2. "What happens when Open-Meteo rate-limits you or the venue Wi-Fi dies mid-demo?"**
"Three layers of resilience. A 5-minute in-memory cache absorbs request bursts. Every request has a 4-second AbortController timeout, so a hang degrades in seconds, not minutes. And on any failure we serve a deterministic, per-city calibrated fallback — historical monsoon baselines with a diurnal model — clearly flagged by an amber 'CALIBRATED FALLBACK TELEMETRY' pill so operators are never misled. The entire engine works identically on fallback data; routing, dispatch and export don't know the difference."

**3. "Routing latency — what happens at a full-city graph with 50,000 nodes?"**
"Our Dijkstra runs a 12-node graph in well under a millisecond; the 50 ms full-dashboard recompute you saw includes hazards, both routes, the dispatch ranking and the forecast chart. At city scale: a binary-heap Dijkstra on a 50k-node road graph is ~50–100 ms per route in the browser, and a production version swaps the linear node-scan for a heap and precomputes contraction hierarchies for the static travel-time layer — the hazard layer is the only dynamic part, and it's edge-local. The two-phase structure (bottleneck filter, then cost optimization) prunes the search space, it doesn't expand it."

**4. "Edge case: all routes flood. What does AquaRoute tell the ambulance?"**
"It degrades honestly, in order. First it excludes every segment past the vehicle's wading limit; if a dry path still exists, that's the route. If none exists, it routes through with heavy penalties and returns the least-bad corridor — then the UI flags residual wading exposure instead of showing a 'safe' badge, and the advisory banner explicitly says no wading-safe corridor exists and recommends holding position with high-clearance rescue support. Meanwhile the dispatch queue has already ranked the flooded choke points for dewatering, because in that scenario the fastest way to move the ambulance is to drain the road."

**5. "Why would a municipal corporation buy this instead of extending their existing GIS/flood-cell system?"**
"Because we're the decision layer their data is missing, not a replacement for it. Flood-cell models are batch, offline, and never met the ambulance dispatcher. Existing GIS has the underpass geometry but no live rainfall-to-route pipeline. AquaRoute ingests both — our city format is JSON-shaped and city-agnostic — and outputs the two things operators actually act on: a per-vehicle route and a ranked pump order, with an exportable incident report that drops into existing CAD/ERP systems. Business model: B2G SaaS per city (command-center license), B2B fleet API for logistics and 108 operators, and the commuter app as the free top-of-funnel that proves the routing daily."

**6. "Your fastest route got a hazard score of 100 and the safe one 70.7 — isn't 70 still dangerous?"**
"Yes — and that's a feature of the number, not the road. 70.7 is the *peak* across four segments, driven by moderate ORR waterlogging (max 12.7 cm) plus Bengaluru's chronic baseline congestion — the ambulance crosses it safely, which is what the 0.1% stall probability and the 25 cm wading bar certify. The tier system is designed to keep pressure on: at 70.7 the corridor is labelled HIGH, the advisory banner stays amber, and the pump queue keeps those segments ranked. We never rebrand a wet road as safe — we reroute around what will actually stop the vehicle, and say so about the rest."

---

## Pre-Demo Checklist

- [ ] `npm run dev` running; page loads with green **LIVE OPEN-METEO TELEMETRY** (or narrate the amber fallback)
- [ ] Browser zoom at 100%, window maximized (layout is responsive down to mobile, but present on desktop)
- [ ] Dry-run the 13-step click-path once
- [ ] Know your three numbers: **100 → 70.7 peak hazard · 40.8 → 12.7 cm depth · 88.2% → 0.1% stall**
- [ ] Backup: if the network dies, demo on — the fallback pill is talking point #2 in Q&A
