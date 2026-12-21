# ASTRASCOPE AI — Phase 8 Geospatial Dataset Report

- **EuroSAT RGB (`eurosat-rgb`, MIT)**: Processed `splits.csv` verified on disk (`train` / `val` / `test`). Explicitly restricted to patch classification — never substituted as pixel segmentation masks.
- **Pixel-Level Semantic Segmentation Datasets**: Investigated `Sen1Floods11` (CC BY 4.0), `SpaceNet` (CC BY-SA 4.0), and `LoveDA` (CC BY 4.0). Because no pixel-labeled GeoTIFF/PNG mask pairs are present in `data/raw/planetary/segmentation/masks`, `check_segmentation_readiness()` continues to return `ready: false` (`no_pixel_masks_available`), preserving scientific integrity.
