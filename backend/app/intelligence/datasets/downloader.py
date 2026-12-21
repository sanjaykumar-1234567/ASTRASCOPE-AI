import zipfile
from pathlib import Path
from typing import Any, Dict, Optional

import requests

from app.intelligence.datasets.catalog import DATA_RAW_DIR, OFFICIAL_DATASETS


def get_raw_target_path(slug: str) -> Path:
    spec = OFFICIAL_DATASETS[slug]
    target_dir = DATA_RAW_DIR / spec.raw_subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    return target_dir / spec.expected_filename


def download_dataset_resumable(
    slug: str,
    overwrite: bool = False,
    timeout_sec: int = 30,
    max_bytes: Optional[int] = None,
) -> Dict[str, Any]:
    """Download an official dataset with HTTP Range resume support.

    Never overwrites a completed file unless overwrite=True.
    """
    if slug not in OFFICIAL_DATASETS:
        raise ValueError(f"Unknown dataset slug: {slug}")

    spec = OFFICIAL_DATASETS[slug]
    dest = get_raw_target_path(slug)
    part_path = dest.with_suffix(dest.suffix + ".part")

    if dest.exists() and not overwrite:
        return {
            "slug": slug,
            "status": "already_present",
            "path": str(dest),
            "bytes": dest.stat().st_size,
            "message": "Existing raw dataset preserved (overwrite=False).",
        }

    existing_bytes = part_path.stat().st_size if part_path.exists() and not overwrite else 0
    headers: Dict[str, str] = {"User-Agent": "ASTRASCOPE-AI/0.2"}
    if existing_bytes > 0:
        headers["Range"] = f"bytes={existing_bytes}-"

    try:
        with requests.get(spec.official_url, headers=headers, stream=True, timeout=timeout_sec) as resp:
            if resp.status_code == 416:
                # Already fully downloaded in .part
                part_path.replace(dest)
                return {
                    "slug": slug,
                    "status": "downloaded",
                    "path": str(dest),
                    "bytes": dest.stat().st_size,
                }

            resp.raise_for_status()
            total_size_hdr = resp.headers.get("Content-Length")
            total_size = int(total_size_hdr) + existing_bytes if total_size_hdr else None

            if max_bytes and total_size and total_size > max_bytes:
                return {
                    "slug": slug,
                    "status": "skipped_size_limit",
                    "path": str(dest),
                    "expected_bytes": total_size,
                    "max_bytes": max_bytes,
                    "manual_instructions": spec.manual_instructions,
                }

            mode = "ab" if resp.status_code == 206 else "wb"
            with open(part_path, mode) as f:
                for chunk in resp.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        f.write(chunk)

        part_path.replace(dest)

        # Auto-extract zip archives safely
        if dest.suffix.lower() == ".zip":
            extract_dir = dest.parent
            with zipfile.ZipFile(dest, "r") as zf:
                zf.extractall(extract_dir)

        return {
            "slug": slug,
            "status": "downloaded",
            "path": str(dest),
            "bytes": dest.stat().st_size,
        }
    except Exception as exc:
        return {
            "slug": slug,
            "status": "download_failed",
            "error": str(exc),
            "partial_bytes": part_path.stat().st_size if part_path.exists() else 0,
            "manual_instructions": spec.manual_instructions,
        }
