import base64
import io
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
from PIL import Image
import tifffile

from app.experiments.tracker import compute_file_sha256
from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR, DATA_RAW_DIR

GEOSPATIAL_RAW_DIR = DATA_RAW_DIR / "planetary" / "geospatial"
GEOSPATIAL_PROC_DIR = DATA_PROCESSED_DIR / "geospatial"


def _extract_epsg_from_geokeys(geokeys: Any) -> Optional[int]:
    if geokeys is None:
        return None
    arr = list(geokeys)
    # GeoKeyDirectoryTag format: [KeyDirectoryVersion, KeyRevision, MinorRevision, NumberOfKeys, (KeyID, TIFFTagLocation, Count, ValueOffset)...]
    if len(arr) < 4:
        return None
    num_keys = int(arr[3])
    for i in range(num_keys):
        base = 4 + i * 4
        if base + 3 >= len(arr):
            break
        key_id, tag_loc, _cnt, val = arr[base : base + 4]
        # 2048 = GeographicTypeGeoKey, 3072 = ProjectedCSTypeGeoKey
        if key_id in (2048, 3072) and tag_loc == 0 and val > 0:
            return int(val)
    return None


def inspect_geotiff(
    filepath: str | Path,
    acquisition_date: Optional[str] = None,
    source: str = "User/Sentinel-2 GeoTIFF",
) -> Dict[str, Any]:
    """Read GeoTIFF metadata, CRS, spatial bounds, bands, NoData, and preview."""
    p = Path(filepath)
    if not p.exists():
        raise FileNotFoundError(f"GeoTIFF not found: {p}")

    with tifffile.TiffFile(p) as tif:
        page = tif.pages[0]
        arr = page.asarray()
        tags = page.tags

        pixel_scale = tags.get(33550).value if 33550 in tags else None
        tiepoint = tags.get(33922).value if 33922 in tags else None
        geokeys = tags.get(34735).value if 34735 in tags else None
        nodata_tag = tags.get(42113).value if 42113 in tags else None

    epsg = _extract_epsg_from_geokeys(geokeys)
    crs_label = f"EPSG:{epsg}" if epsg else "Unknown/Unprojected"

    # Normalize shape to (H, W, C)
    if arr.ndim == 2:
        h, w = arr.shape
        bands = 1
        arr_hwc = arr[:, :, None]
    elif arr.ndim == 3:
        if arr.shape[0] <= 16 and arr.shape[0] < arr.shape[1] and arr.shape[0] < arr.shape[2]:
            bands, h, w = arr.shape
            arr_hwc = np.transpose(arr, (1, 2, 0))
        else:
            h, w, bands = arr.shape
            arr_hwc = arr
    else:
        raise ValueError(f"Unsupported raster dimensions: {arr.shape}")

    # Spatial bounds from ModelTiepointTag (i,j,k, x,y,z) and ModelPixelScaleTag (sx, sy, sz)
    bounds = None
    resolution = None
    if pixel_scale is not None and tiepoint is not None and len(pixel_scale) >= 2 and len(tiepoint) >= 6:
        sx, sy = float(pixel_scale[0]), float(pixel_scale[1])
        x0, y0 = float(tiepoint[3]), float(tiepoint[4])
        west = x0
        north = y0
        east = x0 + w * sx
        south = y0 - h * sy
        bounds = {"west": west, "south": south, "east": east, "north": north}
        resolution = {"pixel_width": sx, "pixel_height": sy}

    nodata_val = None
    nodata_pct = 0.0
    if nodata_tag is not None:
        try:
            nodata_val = float(str(nodata_tag).strip("\x00 "))
            nodata_pct = round(float(np.mean(arr_hwc == nodata_val) * 100.0), 2)
        except Exception:
            nodata_val = str(nodata_tag)

    # Preview RGB PNG (first 3 bands or grayscale)
    vis = arr_hwc[:, :, :3] if bands >= 3 else np.repeat(arr_hwc[:, :, :1], 3, axis=2)
    vis_f = vis.astype(np.float32)
    v_min, v_max = np.nanpercentile(vis_f, 2), np.nanpercentile(vis_f, 98)
    if v_max > v_min:
        vis_norm = ((vis_f - v_min) / (v_max - v_min) * 255.0).clip(0, 255).astype(np.uint8)
    else:
        vis_norm = np.zeros_like(vis_f, dtype=np.uint8)
    im = Image.fromarray(vis_norm)
    im.thumbnail((512, 512))
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    preview_uri = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

    return {
        "filename": p.name,
        "filepath": str(p),
        "sha256": compute_file_sha256(p),
        "source": source,
        "acquisition_date": acquisition_date or "unspecified",
        "crs": crs_label,
        "epsg": epsg,
        "width": int(w),
        "height": int(h),
        "bands": int(bands),
        "dtype": str(arr.dtype),
        "resolution": resolution,
        "bounds": bounds,
        "nodata_value": nodata_val,
        "nodata_pct": nodata_pct,
        "is_georeferenced": bool(epsg and bounds),
        "preview_data_uri": preview_uri,
    }


def list_geospatial_rasters() -> List[Dict[str, Any]]:
    GEOSPATIAL_RAW_DIR.mkdir(parents=True, exist_ok=True)
    GEOSPATIAL_PROC_DIR.mkdir(parents=True, exist_ok=True)
    items: List[Dict[str, Any]] = []
    for p in sorted(GEOSPATIAL_RAW_DIR.glob("*.tif")) + sorted(GEOSPATIAL_RAW_DIR.glob("*.tiff")):
        try:
            meta = inspect_geotiff(p)
            items.append(meta)
        except Exception as exc:
            items.append({"filename": p.name, "filepath": str(p), "error": str(exc), "is_georeferenced": False})
    return items


def ingest_geotiff(filepath: str | Path, slug: str, acquisition_date: Optional[str] = None, source: str = "Sentinel-2 GeoTIFF") -> Dict[str, Any]:
    meta = inspect_geotiff(filepath, acquisition_date=acquisition_date, source=source)
    out_dir = GEOSPATIAL_PROC_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest = {
        **meta,
        "slug": slug,
        "ingested_at": datetime.now(timezone.utc).isoformat(),
        "provenance_note": "Real georeferenced GeoTIFF raster metadata.",
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest
