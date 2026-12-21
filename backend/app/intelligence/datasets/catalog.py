from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List

PROJECT_ROOT = Path(__file__).resolve().parents[4]
DATA_RAW_DIR = PROJECT_ROOT / "data" / "raw"
DATA_PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"


@dataclass(frozen=True)
class OfficialDatasetSpec:
    slug: str
    name: str
    domain: str
    source_name: str
    official_url: str
    license_name: str
    raw_subdir: str
    expected_filename: str
    classes: List[str]
    manual_instructions: str


GALAXY10_CLASSES = [
    "Disturbed Galaxies",
    "Merging Galaxies",
    "Round Smooth Galaxies",
    "In-between Round Smooth Galaxies",
    "Cigar Shaped Smooth Galaxies",
    "Barred Spiral Galaxies",
    "Unbarred Tight Spiral Galaxies",
    "Unbarred Loose Spiral Galaxies",
    "Edge-on Galaxies without Bulge",
    "Edge-on Galaxies with Bulge",
]

EUROSAT_CLASSES = [
    "AnnualCrop",
    "Forest",
    "HerbaceousVegetation",
    "Highway",
    "Industrial",
    "Pasture",
    "PermanentCrop",
    "Residential",
    "River",
    "SeaLake",
]

OFFICIAL_DATASETS: Dict[str, OfficialDatasetSpec] = {
    "galaxy10-decals": OfficialDatasetSpec(
        slug="galaxy10-decals",
        name="Galaxy10 DECaLS",
        domain="cosmic",
        source_name="Zenodo / astroNN (DESI Legacy Imaging Surveys + Galaxy Zoo)",
        official_url="https://zenodo.org/records/10845026/files/Galaxy10_DECals.h5",
        license_name="MIT (code) / DESI Legacy Surveys & Galaxy Zoo attribution",
        raw_subdir="cosmic/galaxy10_decals",
        expected_filename="Galaxy10_DECals.h5",
        classes=GALAXY10_CLASSES,
        manual_instructions=(
            "Download Galaxy10_DECals.h5 from https://zenodo.org/records/10845026 "
            "and place it at data/raw/cosmic/galaxy10_decals/Galaxy10_DECals.h5"
        ),
    ),
    "eurosat-rgb": OfficialDatasetSpec(
        slug="eurosat-rgb",
        name="EuroSAT (Sentinel-2 RGB)",
        domain="planetary",
        source_name="Zenodo / Helber et al. (Copernicus Sentinel-2)",
        official_url="https://zenodo.org/records/7711810/files/EuroSAT_RGB.zip",
        license_name="MIT License (Copernicus Sentinel Data Terms)",
        raw_subdir="planetary/eurosat",
        expected_filename="EuroSAT_RGB.zip",
        classes=EUROSAT_CLASSES,
        manual_instructions=(
            "Download EuroSAT_RGB.zip from https://zenodo.org/records/7711810 "
            "and place it at data/raw/planetary/eurosat/EuroSAT_RGB.zip (or extract into EuroSAT_RGB/)."
        ),
    ),
    "uci-air-quality": OfficialDatasetSpec(
        slug="uci-air-quality",
        name="UCI Air Quality",
        domain="atmospheric",
        source_name="UCI Machine Learning Repository (ID 360)",
        official_url="https://archive.ics.uci.edu/static/public/360/air+quality.zip",
        license_name="CC BY 4.0",
        raw_subdir="atmospheric/uci_air_quality",
        expected_filename="air+quality.zip",
        classes=[],
        manual_instructions=(
            "Download air+quality.zip from https://archive.ics.uci.edu/dataset/360/air+quality "
            "and place it at data/raw/atmospheric/uci_air_quality/air+quality.zip."
        ),
    ),
}
