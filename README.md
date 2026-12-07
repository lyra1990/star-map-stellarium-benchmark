# Star Map Stellarium Benchmark — Open Astronomical Verification & Print Spec Kit

A zero-dependency, MIT-licensed Node.js astronomical verification engine, 8-scenario **Stellarium** benchmark dataset (`41` bright-star geometric Alt/Az checks, **max spherical angular difference `0.00004°` / `0.14″`**), and printable star map trim geometry specification.

This repository mirrors the clean-room calculation engine powering **[Zenith Star Map (starmap.fly)](https://starmap.fly/)**, so developers, astronomers, and DIY print makers can independently verify how J2000 Hipparcos stars are transformed into local geometric Altitude/Azimuth coordinates without black-box claims.

## Quick Start

Requires Node.js 18+ (zero external npm packages):

```bash
# 1. Run all 8 global astronomical scenarios (41 bright-star checks) + 2 IANA DST edge-case tests
node cli.mjs verify

# 2. Compute geometric Alt/Az for any benchmark star (default: Rigel HIP 24436 over London)
node cli.mjs check --utc 2020-02-14T21:00:00Z --lat 51.5074 --lon -0.1278 --hip 24436

# 3. Output all 7 printable poster sizes, mm trim boxes, 300 ppi dimensions & US Letter crop-mark specs
node cli.mjs print-specs
```

## Astronomical Model & Honest Scope Boundaries

- **Catalog & Epoch:** [ESA Hipparcos Catalogue](https://www.cosmos.esa.int/web/hipparcos) / Bright Star J2000.0 ICRS coordinates (BSD-3-Clause).
- **Precession & Nutation:** IAU 2006 P03 equatorial precession (Capitaine, Wallace & Chapront 2003) + leading 15 lunisolar terms of IAU 2000B nutation.
- **Sidereal Time & ΔT:** Capitaine et al. (2003) eq. 43 GMST + equation of the equinoxes (GAST) with Espenak–Meeus ΔT polynomials (`1970–2099`).
- **Horizon & Projection:** Geometric horizon (**atmospheric refraction OFF**) and zenith-centered stereographic projection (`r = tan((90° − Alt) / 2)`, North top `0°`, East left `90°`).
- **Intentional Model Boundaries:** Per-star proper motion, atmospheric refraction, Sun, Moon, planets, satellites, terrain occlusion, and light pollution are omitted. This benchmark verifies agreement between calculation routines under identical J2000 inputs (`Benchmarked against Stellarium reference routines`, not an official Stellarium endorsement).

## 8-Scenario Benchmark Results vs. Stellarium C Reference Routines

Compared against a local C harness linked to Stellarium's `src/core/planetsephems/precession.c` and `sidereal_time.c` (commit `f06bef36fad0f1d6cfbfbf96b1f32479b02187ba`) with shared J2000 coordinates, observer lat/lon, `JD(UT)`, and `JDE` (geometric horizon, refraction OFF):

| Scenario | Location & Local Civil Time | Converted UTC | Checks (>10°) | Max Spherical Diff |
| :--- | :--- | :--- | :---: | :---: |
| **London (Northern Winter)** | `51.5074°, -0.1278°` · `2020-02-14 21:00` | `2020-02-14T21:00:00Z` | 6 | `0.00001°` (`0.04″`) |
| **Sydney (Southern Winter)** | `-33.8688°, 151.2093°` · `2022-06-18 21:00` | `2022-06-18T11:00:00Z` | 5 | `0.00001°` (`0.04″`) |
| **New York (Leap Day)** | `40.7128°, -74.0060°` · `2020-02-29 21:30` | `2020-03-01T02:30:00Z` | 5 | `0.00001°` (`0.04″`) |
| **Tokyo (Summer Triangle)** | `35.6762°, 139.6503°` · `2024-08-15 22:00` | `2024-08-15T13:00:00Z` | 5 | `0.00001°` (`0.05″`) |
| **Los Angeles (DST Fall-Back)** | `34.0522°, -118.2437°` · `2024-11-03 01:30` (PST) | `2024-11-03T09:30:00Z` | 5 | `0.00001°` (`0.04″`) |
| **Reykjavik (Solstice 64° N)** | `64.1466°, -21.9426°` · `2025-12-21 22:00` | `2025-12-21T22:00:00Z` | 5 | `0.00001°` (`0.04″`) |
| **Cape Town (1970 Lower Bound)** | `-33.9249°, 18.4241°` · `1970-06-21 21:00` | `1970-06-21T19:00:00Z` | 5 | `0.00001°` (`0.02″`) |
| **Paris (2099 Upper Bound)** | `48.8566°, 2.3522°` · `2099-07-04 23:30` | `2099-07-04T21:30:00Z` | 5 | `0.00004°` (`0.14″`) |

**Automated IANA DST edge cases:**
- Spring-forward skipped hour (`2024-03-10 02:30 America/New_York`): cleanly flagged as `skipped`.
- Fall-back repeated hour (`2024-11-03 01:30 America/Los_Angeles`): cleanly flagged as `ambiguous` with both `UTC-07:00` (PDT) and `UTC-08:00` (PST) exposed.

## Printable Star Map Trim & Calibration Geometry (`data/print-specs.json`)

| Format | Sheet / Trim Box (mm) | 300 ppi PNG (px) | Calibration & Notes |
| :--- | :--- | :--- | :--- |
| **8×10 in** | `203.2 × 254.0 mm` | `2400 × 3000 px` | Standard US/Canada frame |
| **US Letter 8×10 Trim Sheet** | `215.9 × 279.4 mm` (`8.5×11 in`) | `2550 × 3300 px` | 4 corner crop marks to `8×10 in` + top `2.00 in` (`50.8 mm`) scale check bar |
| **A4** | `210.0 × 297.0 mm` | `2480 × 3508 px` | UK / EU / AU home & office standard |
| **11×14 in** | `279.4 × 355.6 mm` | `3300 × 4200 px` | Medium wall frame / matted `16×20` |
| **16×20 in** | `406.4 × 508.0 mm` | `4800 × 6000 px` | Gallery frame (vector PDF recommended) |
| **18×24 in** | `457.2 × 609.6 mm` | `5400 × 7200 px` | Statement poster (vector PDF recommended) |
| **A3** | `297.0 × 420.0 mm` | `3508 × 4961 px` | Large UK / EU / AU poster frame |

## Free Browser-Local Custom Star Map Generator (No CLI Required)

Want to generate and print a watermark-free custom star map directly in your browser (pure-vector PDF, crisp SVG, and 300 ppi sRGB PNG across all 7 print sizes and 4 archival palettes, with zero accounts and zero uploads)?

- **[Zenith Star Map — Free Custom Star Map Generator](https://starmap.fly/)**
- **[Printable Star Map in 7 Exact Sizes (PDF, SVG & PNG)](https://starmap.fly/printable-star-map)**
- **[Full Astronomical Accuracy & Stellarium Verification Report](https://starmap.fly/accuracy)**
- **[How to Print an 8×10 Star Map on US Letter Paper at Home](https://starmap.fly/how-to-print-star-map)**
- **[Star Map Makers Compared (Free Files vs. Shipped Prints)](https://starmap.fly/compare)**

## License

MIT
