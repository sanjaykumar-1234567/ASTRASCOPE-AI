# ASTRASCOPE AI — Phase 6 Scientific Validation Report

## Scientific Integrity & Provenance Rules Enforced
1. **Satellite Mission Lab**: SGP4 propagation (`sgp4-2.27`) is preserved; all coordinates are validated (`lat ∈ [-90, 90]`, `lon ∈ [-180, 180]`, `alt_km ∈ [80, 60000]`), antimeridian crossings are split at `±180°`, and sensor footprints use spherical-Earth horizon geometry at a documented `10.0°` elevation angle. Live CelesTrak TLE vs cached public TLE snapshot is explicitly distinguished.
2. **Solar System Explorer**: Uses documented JPL J2000.0 physical parameters (semi-major axis, orbital period, mean radius, known moons) and explicitly labels Keplerian animation as non-ephemeris, distinguishing `Scientific Log-AU Scale` from `Educational (Not to Scale)`.
3. **Cosmic Intelligence**: Completely separated from the Solar System scene. Procedural galaxy, nebula, and cluster structures are labeled `PROCEDURAL / ILLUSTRATIVE STRUCTURE (NOT TELESCOPE IMAGE)`, while queried SDSS DR18 objects are labeled `REAL OBSERVATION`. Galaxy10 remains honestly un-trained until `Galaxy10_DECals.h5` is supplied.
4. **Atmospheric 3D Laboratory**: Distinguishes `[SIMULATED SCENARIO]` 3D wind/shell visuals from UCI Air Quality historical diagnostics and Open-Meteo `REAL_MODEL_FORECAST (Open-Meteo ECMWF IFS)` profiles.
5. **Geospatial Integrity**: `EuroSAT_RGB` remains explicitly `N/A (Non-georeferenced)` and is never placed on geographic coordinates. Uploaded GeoJSON layers validate WGS84 coordinates before registration.
