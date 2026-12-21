import json
from pathlib import Path
from typing import Any, Dict, List
import numpy as np
import tifffile

from app.intelligence.planetary.geospatial import GEOSPATIAL_PROC_DIR, GEOSPATIAL_RAW_DIR, inspect_geotiff

DISASTER_CAPABILITIES = [
    {
        "id": "deforestation",
        "name": "Deforestation Detection",
        "required_bands": ["Red", "NIR"],
        "index": "NDVI",
        "description": "Monitors canopy loss via bi-temporal NDVI decline on georeferenced Sentinel-2/Landsat rasters.",
    },
    {
        "id": "urban-expansion",
        "name": "Urban Expansion Monitoring",
        "required_bands": ["NIR", "SWIR"],
        "index": "NDBI",
        "description": "Detects built-up surface growth using Normalized Difference Built-up Index (NDBI).",
    },
    {
        "id": "flood-extent",
        "name": "Flood Extent Mapping",
        "required_bands": ["Green", "NIR"],
        "index": "NDWI",
        "description": "Identifies inundated surfaces via McFeeters NDWI water thresholding.",
    },
    {
        "id": "wildfire-burn-scar",
        "name": "Wildfire Burn-Scar Analysis",
        "required_bands": ["NIR", "SWIR2"],
        "index": "NBR",
        "description": "Maps burn severity using Normalized Burn Ratio (NBR) and dNBR.",
    },
    {
        "id": "vegetation-health",
        "name": "Vegetation Health Monitoring",
        "required_bands": ["Red", "NIR"],
        "index": "NDVI",
        "description": "Assesses photosynthetic vigor across agricultural and forest tiles.",
    },
    {
        "id": "water-body-change",
        "name": "Water-Body Change Analysis",
        "required_bands": ["Green", "NIR"],
        "index": "NDWI",
        "description": "Tracks reservoir, river, and coastal surface water area changes over time.",
    },
]


def compute_spectral_indices_from_bands(
    red: np.ndarray,
    green: np.ndarray,
    nir: np.ndarray,
    swir: np.ndarray | None = None,
) -> Dict[str, Any]:
    """Compute NDVI, NDWI, and optional NDBI/NBR summary statistics from spectral bands."""
    eps = 1e-6
    r = red.astype(np.float32)
    g = green.astype(np.float32)
    n = nir.astype(np.float32)

    ndvi = (n - r) / (n + r + eps)
    ndwi = (g - n) / (g + n + eps)

    out: Dict[str, Any] = {
        "NDVI": {
            "mean": round(float(np.nanmean(ndvi)), 4),
            "min": round(float(np.nanmin(ndvi)), 4),
            "max": round(float(np.nanmax(ndvi)), 4),
            "vegetation_fraction": round(float(np.mean(ndvi > 0.2)), 4),
        },
        "NDWI": {
            "mean": round(float(np.nanmean(ndwi)), 4),
            "min": round(float(np.nanmin(ndwi)), 4),
            "max": round(float(np.nanmax(ndwi)), 4),
            "water_fraction": round(float(np.mean(ndwi > 0.0)), 4),
        },
    }

    if swir is not None:
        s = swir.astype(np.float32)
        ndbi = (s - n) / (s + n + eps)
        nbr = (n - s) / (n + s + eps)
        out["NDBI"] = {
            "mean": round(float(np.nanmean(ndbi)), 4),
            "built_up_fraction": round(float(np.mean(ndbi > 0.0)), 4),
        }
        out["NBR"] = {
            "mean": round(float(np.nanmean(nbr)), 4),
            "burn_scar_fraction": round(float(np.mean(nbr < -0.1)), 4),
        }
    return out


def analyze_geospatial_disaster_readiness() -> Dict[str, Any]:
    """Inspect real GeoTIFFs in data/raw/planetary/geospatial/ and compute indices if multi-band."""
    GEOSPATIAL_RAW_DIR.mkdir(parents=True, exist_ok=True)
    tifs = sorted(GEOSPATIAL_RAW_DIR.glob("*.tif")) + sorted(GEOSPATIAL_RAW_DIR.glob("*.tiff"))

    if not tifs:
        return {
            "status": "awaiting_georeferenced_data",
            "rasters_found": 0,
            "capabilities": DISASTER_CAPABILITIES,
            "supported_sensors": [
                {"sensor": "Sentinel-2 L2A", "source": "Copernicus Data Space", "bands": 13},
                {"sensor": "Landsat 8/9 OLI", "source": "USGS EarthExplorer", "bands": 11},
            ],
            "note": (
                "Place multi-band georeferenced Sentinel-2 or Landsat GeoTIFFs in "
                "data/raw/planetary/geospatial/ to compute NDVI, NDWI, NBR, and NDBI."
            ),
        }

    manifest_by_file: Dict[str, Dict[str, Any]] = {}
    if GEOSPATIAL_PROC_DIR.exists():
        for mf in GEOSPATIAL_PROC_DIR.glob("*/manifest.json"):
            try:
                mdata = json.loads(mf.read_text(encoding="utf-8"))
                if mdata.get("filename"):
                    manifest_by_file[mdata["filename"]] = mdata
            except Exception:
                pass

    analyzed: List[Dict[str, Any]] = []
    for p in tifs:
        mdata = manifest_by_file.get(p.name, {})
        meta = inspect_geotiff(
            p,
            acquisition_date=mdata.get("acquisition_date"),
            source=mdata.get("source", "User/Sentinel-2 GeoTIFF"),
        )
        arr = tifffile.imread(p)
        if arr.ndim == 3 and arr.shape[0] <= 16 and arr.shape[0] < arr.shape[1]:
            arr = np.transpose(arr, (1, 2, 0))
        indices = None
        if arr.ndim == 3 and arr.shape[2] >= 4:
            # Standard B2/B3/B4/B8/B11 ordering
            green = arr[:, :, 1]
            red = arr[:, :, 2]
            nir = arr[:, :, 3]
            swir = arr[:, :, 4] if arr.shape[2] >= 5 else None
            indices = compute_spectral_indices_from_bands(red, green, nir, swir)
        analyzed.append({"metadata": meta, "spectral_indices": indices})

    return {
        "status": "ready",
        "rasters_found": len(analyzed),
        "note": f"Computed NDVI, NDWI, NDBI, and NBR spectral indices from {len(analyzed)} georeferenced multi-band GeoTIFF(s).",
        "capabilities": DISASTER_CAPABILITIES,
        "rasters": analyzed,
    }
