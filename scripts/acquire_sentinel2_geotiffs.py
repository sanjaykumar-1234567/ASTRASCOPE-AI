"""Acquire real georeferenced Sentinel-2 L2A multi-band GeoTIFFs via Microsoft Planetary Computer STAC."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Dict, List

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "backend"))

from app.intelligence.planetary.geospatial import GEOSPATIAL_RAW_DIR, ingest_geotiff
from app.intelligence.planetary.indices import analyze_geospatial_disaster_readiness

STAC_SEARCH_URL = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
CROP_URL_TMPL = (
    "https://planetarycomputer.microsoft.com/api/data/v1/item/crop/"
    "{minx},{miny},{maxx},{maxy}.tif"
)

SCENES: List[Dict[str, Any]] = [
    {
        "slug": "amazon-manaus-s2-l2a",
        "filename": "amazon_manaus_s2_l2a.tif",
        "bbox": [-60.05, -3.15, -59.95, -3.05],
        "description": "Amazon / Rio Negro Confluence (Manaus, Brazil) — tropical forest, river water, and urban edge",
    },
    {
        "slug": "sf-bay-urban-water-s2-l2a",
        "filename": "sf_bay_urban_water_s2_l2a.tif",
        "bbox": [-122.45, 37.75, -122.35, 37.85],
        "description": "San Francisco Bay (California, USA) — urban built-up, bay water, and coastal vegetation",
    },
]


def acquire_scene(client: httpx.Client, scene: Dict[str, Any]) -> Dict[str, Any]:
    GEOSPATIAL_RAW_DIR.mkdir(parents=True, exist_ok=True)
    out_path = GEOSPATIAL_RAW_DIR / scene["filename"]

    search_resp = client.post(
        STAC_SEARCH_URL,
        json={
            "collections": ["sentinel-2-l2a"],
            "bbox": scene["bbox"],
            "limit": 5,
            "query": {"eo:cloud_cover": {"lt": 15}},
        },
        timeout=30,
    )
    search_resp.raise_for_status()
    features = search_resp.json().get("features", [])
    if not features:
        raise RuntimeError(f"No low-cloud Sentinel-2 L2A scenes found for {scene['slug']}")

    # Pick lowest cloud cover scene
    item = min(features, key=lambda f: f.get("properties", {}).get("eo:cloud_cover", 100.0))
    item_id = item["id"]
    acq_dt = item["properties"]["datetime"]
    cloud_cover = item["properties"].get("eo:cloud_cover")

    minx, miny, maxx, maxy = scene["bbox"]
    crop_url = CROP_URL_TMPL.format(minx=minx, miny=miny, maxx=maxx, maxy=maxy)
    params = [
        ("collection", "sentinel-2-l2a"),
        ("item", item_id),
        ("assets", "B02"),
        ("assets", "B03"),
        ("assets", "B04"),
        ("assets", "B08"),
        ("assets", "B11"),
        ("width", "256"),
        ("height", "256"),
    ]
    tif_resp = client.get(crop_url, params=params, timeout=60, follow_redirects=True)
    tif_resp.raise_for_status()
    out_path.write_bytes(tif_resp.content)

    manifest = ingest_geotiff(
        out_path,
        slug=scene["slug"],
        acquisition_date=acq_dt,
        source=f"Copernicus Sentinel-2 L2A (Planetary Computer STAC item {item_id}, cloud={cloud_cover}%)",
    )
    manifest["description"] = scene["description"]
    manifest["band_order"] = ["B02 (Blue)", "B03 (Green)", "B04 (Red)", "B08 (NIR)", "B11 (SWIR1)", "Alpha"]
    return manifest


def main() -> None:
    manifests = []
    with httpx.Client() as client:
        for scene in SCENES:
            m = acquire_scene(client, scene)
            manifests.append(
                {
                    "filename": m["filename"],
                    "crs": m["crs"],
                    "width": m["width"],
                    "height": m["height"],
                    "bands": m["bands"],
                    "is_georeferenced": m["is_georeferenced"],
                    "acquisition_date": m["acquisition_date"],
                    "source": m["source"],
                }
            )
    readiness = analyze_geospatial_disaster_readiness()
    print(json.dumps({"acquired": manifests, "disaster_status": readiness["status"], "rasters_found": readiness["rasters_found"]}, indent=2))


if __name__ == "__main__":
    main()
