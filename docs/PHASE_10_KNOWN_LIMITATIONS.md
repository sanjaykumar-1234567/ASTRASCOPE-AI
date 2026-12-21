# ASTRASCOPE AI — Phase 10 Known Limitations

1. **Galaxy10 DECaLS (~2.7 GB HDF5)**: Not present on disk; supervised Cosmic classification remains gated (`400`) until manually downloaded from Zenodo `10845026`.
2. **Pixel-Level Geospatial Segmentation**: No pixel-labeled GeoTIFF/PNG mask pairs exist in `data/raw/planetary/segmentation/masks`; `PlanetaryUNet` remains un-trained.
3. **SDSS DR18 Live Network Timeout**: `skyserver.sdss.org` timed out on connect from the current network environment; `CosmicDeepLearningView` displays the live status error and renders the Galaxy10 taxonomy chart instead of fabricating SDSS records.
4. **OpenAQ v3**: Requires user-configured `X-API-Key` credentials.
5. **CPU Compute**: PyTorch models trained on CPU (`torch 2.16.0+cpu`); larger batch/epoch sweeps require GPU acceleration.
6. **Single-Tenant Auth**: Intended for local/research deployment behind a reverse proxy if exposed externally.
