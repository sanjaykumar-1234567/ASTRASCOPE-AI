# ASTRASCOPE AI — Visualization Integration Guide

## 1. Interactive 3D Earth (`EarthGlobe3D.tsx`) & Shared Cesium Config (`cesiumConfig.ts`)
- **Engine**: CesiumJS (`Viewer`, `ImageryLayer`, `EllipsoidTerrainProvider`, `ScreenSpaceEventHandler`).
- **Option A — Authenticated Provider (`VITE_CESIUM_ION_TOKEN`)**:
  - Set `VITE_CESIUM_ION_TOKEN=<your_public_ion_token>` in `.env` (never commit secrets).
  - Automatically defaults to `Cesium Ion World Imagery` when configured; falls back to keyless OpenStreetMap with a visible warning if the token is missing or invalid.
- **Option B — Keyless Public Providers (Default)**:
  - OpenStreetMap Standard (`tile.openstreetmap.org`, `© OpenStreetMap contributors`)
  - NASA GIBS Blue Marble (`gibs.earthdata.nasa.gov`, `NASA EOSDIS GIBS`)
  - Cesium `GridImageryProvider` (built-in offline procedural fallback)
  - Note: CartoDB Dark Matter (`basemaps.cartocdn.com`) was removed because it serves HTTP 200 tiles with an "API KEY REQUIRED" watermark.
- **Failure Handling**: Each external provider attaches an `errorEvent` listener. If tile requests fail repeatedly (e.g., offline environment or blocked domain), the component automatically switches to `GridImageryProvider` and displays a non-blocking warning banner.

## 2. 3D Celestial Explorer (`CelestialExplorer3D.tsx`)
- **Engine**: Three.js + `@react-three/fiber` + `@react-three/drei`.
- **Scene Elements**: Procedural `Stars` field, emissive Sun with `pointLight`, 6 planets (Mercury–Saturn with tilted ring geometry), orbital path `Line`s, and `OrbitControls`.
- **Scientific Distinction**: Scene radii, distances, and orbital speeds are compressed for interactive 3D inspection and explicitly flagged as **Illustrative Scale (Non-Ephemeris)** in both the UI and metadata panel.

## 3. Atmospheric Visualization (`AtmosphericGlobe3D.tsx`)
- **Engine**: Three.js + `@react-three/fiber` + `@react-three/drei`.
- **Scene Elements**: Central Earth sphere + wireframe lat/lon graticule, 4 concentric translucent atmospheric shells (Troposphere, Stratosphere, Mesosphere, Thermosphere), and 900 animated wind particles (`THREE.Points`).
- **Controls**: Individual shell visibility toggles, Wind Speed Multiplier (`0.2x–3.0x`), and Flow Azimuth (`-180°` to `+180°`).

## 4. Satellite Orbit Visualization (`SatelliteOrbit3D.tsx`)
- **Engine**: CesiumJS (`SampledPositionProperty`, `LagrangePolynomialApproximation`, `PathGraphics`, `Clock`).
- **Trajectories**: 4 sample satellites (`ISS-Sample`, `Sentinel-2-Sample`, `Terra-EOS-Sample`, `HST-Sample`) propagated over a 2-hour window using circular inclination/RAAN geometry.
- **Controls**: Satellite selection (with `viewer.trackedEntity`), Play/Pause, speed multipliers (`1x`, `10x`, `60x`, `300x`), and timeline scrubber.
- **Scientific Distinction**: Explicitly labelled **Sample Orbital Data (Not Live TLE Tracking)**.
