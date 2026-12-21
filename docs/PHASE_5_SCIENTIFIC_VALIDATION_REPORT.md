# ASTRASCOPE AI — Phase 5 Scientific Validation Report

- **Planetary Model Explorer**: Uses NASA Planetary Fact Sheet mean physical values; surface materials are explicitly labeled *Illustrative Procedural Surface Material*.
- **Solar System Explorer**: Explicitly separates *Scientific Log-AU Scale* (with documented logarithmic compression rationale) from *Educational (Not to Scale)* mode; never claims precision ephemerides.
- **Spacecraft Explorer**: Generic multi-part procedural meshes are explicitly labeled *Generic Procedural Spacecraft Geometry*, separated from real SGP4 NORAD tracking parameters.
- **Atmospheric 3D Lab**: 3D wind/shell scene is explicitly tagged `[SIMULATED SCENARIO]`, while anomaly counts come from real `UCI Air Quality` test observations.
- **Procedural Generator**: Deterministic `mulberry32(seed)` PRNG ensures identical geometry across runs and exports valid binary `.glb` via `GLTFExporter`.
