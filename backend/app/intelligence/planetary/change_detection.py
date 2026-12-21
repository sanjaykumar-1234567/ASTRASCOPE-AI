import base64
import io
import math
from pathlib import Path
from typing import Any, Dict, Optional
import numpy as np
from PIL import Image
import tifffile

from app.intelligence.planetary.geospatial import inspect_geotiff


def _bounds_overlap(b1: Dict[str, float], b2: Dict[str, float], tol: float = 1e-6) -> bool:
    return not (
        b1["east"] <= b2["west"] + tol
        or b2["east"] <= b1["west"] + tol
        or b1["north"] <= b2["south"] + tol
        or b2["north"] <= b1["south"] + tol
    )


def detect_bitemporal_change(
    before_path: str | Path,
    after_path: str | Path,
    before_date: Optional[str] = None,
    after_date: Optional[str] = None,
    change_threshold: float = 0.20,
) -> Dict[str, Any]:
    """Compare two georeferenced GeoTIFF observations of the same geographic area."""
    m1 = inspect_geotiff(before_path, acquisition_date=before_date)
    m2 = inspect_geotiff(after_path, acquisition_date=after_date)

    warnings = []
    if not (m1["is_georeferenced"] and m2["is_georeferenced"]):
        return {
            "status": "incompatible_observations",
            "reason": "Both inputs must be georeferenced GeoTIFFs with valid CRS and spatial bounds.",
            "before": m1,
            "after": m2,
        }

    if m1["epsg"] != m2["epsg"]:
        return {
            "status": "incompatible_observations",
            "reason": f"CRS mismatch: {m1['crs']} vs {m2['crs']}. Reprojection required before change detection.",
            "before": m1,
            "after": m2,
        }

    if m1["width"] != m2["width"] or m1["height"] != m2["height"]:
        return {
            "status": "incompatible_observations",
            "reason": f"Raster dimension mismatch: {m1['width']}x{m1['height']} vs {m2['width']}x{m2['height']}.",
            "before": m1,
            "after": m2,
        }

    if not _bounds_overlap(m1["bounds"], m2["bounds"]):
        return {
            "status": "incompatible_observations",
            "reason": "Spatial bounds do not overlap; observations cover different geographic areas.",
            "before": m1,
            "after": m2,
        }

    if m1["acquisition_date"] == m2["acquisition_date"] and m1["acquisition_date"] != "unspecified":
        warnings.append("Acquisition timestamps are identical; change map may reflect zero temporal delta.")

    arr1 = tifffile.imread(before_path).astype(np.float32)
    arr2 = tifffile.imread(after_path).astype(np.float32)
    if arr1.ndim == 3 and arr1.shape[0] <= 16 and arr1.shape[0] < arr1.shape[1]:
        arr1 = np.transpose(arr1, (1, 2, 0))
        arr2 = np.transpose(arr2, (1, 2, 0))
    if arr1.ndim == 2:
        arr1 = arr1[:, :, None]
        arr2 = arr2[:, :, None]

    # Normalize jointly by max dynamic range
    scale = max(float(np.max(arr1)), float(np.max(arr2)), 1.0)
    diff = np.mean(np.abs(arr2 - arr1) / scale, axis=2)
    changed_mask = diff >= change_threshold
    changed_pixels = int(changed_mask.sum())
    total_pixels = int(changed_mask.size)
    changed_pct = round((changed_pixels / total_pixels) * 100.0, 2) if total_pixels > 0 else 0.0

    # Area estimation in m^2 / km^2
    px_w = m1["resolution"]["pixel_width"]
    px_h = m1["resolution"]["pixel_height"]
    if m1["epsg"] == 4326:
        # Approximate degree-to-meter at center latitude
        center_lat = (m1["bounds"]["north"] + m1["bounds"]["south"]) / 2.0
        m_per_deg_lat = 111_320.0
        m_per_deg_lon = 111_320.0 * math.cos(math.radians(center_lat))
        pixel_area_m2 = (px_w * m_per_deg_lon) * (px_h * m_per_deg_lat)
        warnings.append("EPSG:4326 degree units converted to approximate m² at center latitude.")
    else:
        pixel_area_m2 = px_w * px_h

    changed_area_m2 = changed_pixels * pixel_area_m2
    changed_area_km2 = changed_area_m2 / 1_000_000.0

    # Visual change overlay (cyan unchanged, amber/red changed)
    overlay = np.zeros((diff.shape[0], diff.shape[1], 3), dtype=np.uint8)
    overlay[..., 0] = np.where(changed_mask, 245, 15)
    overlay[..., 1] = np.where(changed_mask, 158, 35)
    overlay[..., 2] = np.where(changed_mask, 11, 70)
    im = Image.fromarray(overlay)
    im.thumbnail((512, 512))
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    change_uri = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

    return {
        "status": "completed",
        "before": m1,
        "after": m2,
        "change_threshold": change_threshold,
        "changed_pixels": changed_pixels,
        "total_pixels": total_pixels,
        "changed_percentage": changed_pct,
        "changed_area_m2": round(changed_area_m2, 2),
        "changed_area_km2": round(changed_area_km2, 6),
        "change_map_data_uri": change_uri,
        "warnings": warnings,
    }
