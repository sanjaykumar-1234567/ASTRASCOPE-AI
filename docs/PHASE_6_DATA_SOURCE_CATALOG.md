# ASTRASCOPE AI — Phase 6 Data Source Catalog

All sources are registered in `backend/app/services/source_registry.py` and persisted in `data_source_status_records`:

| Source ID | Domain | Provider | License | Access Mode |
|---|---|---|---|---|
| `nasa_gibs` | Earth Observation | NASA EOSDIS GIBS | NASA Open Data | Public Keyless WMTS |
| `copernicus_stac` | Earth Observation | Copernicus Sentinel-2 L2A (Element84 Earth Search) | Copernicus Sentinel Terms | Public STAC JSON |
| `usgs_epqs` | Earth Observation | USGS 3DEP National Map EPQS | USGS Public Domain | Public REST JSON |
| `nasa_pds` | Planetary Science | NASA Planetary Data System | NASA PDS Open Data | Public REST JSON |
| `sdss_dr18` | Astronomy | SDSS DR18 SkyServer | SDSS Public License | Public SQL REST |
| `mast_jwst` | Astronomy | STScI MAST JWST Public Archive | STScI Open Data | Public POST API |
| `galaxy10_decals` | Astronomy | Zenodo Record 10845026 | CC BY 4.0 | Manual / Resumable HDF5 |
| `open_meteo` | Atmospheric | Open-Meteo (ECMWF IFS / ERA5) | CC BY 4.0 | Public REST JSON |
| `openaq_v3` | Atmospheric | OpenAQ Global Air Quality | CC BY 4.0 | API Key required on v3 |
| `nasa_3d_resources` | 3D Assets | NASA 3D Resources GitHub | NASA Open Source / Public Domain | Public GitHub Raw |
