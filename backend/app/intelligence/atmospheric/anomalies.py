from typing import Any, Dict, List
import numpy as np
import pandas as pd
import requests

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR


def detect_air_quality_anomalies(
    target_col: str = "CO(GT)",
    z_threshold: float = 2.5,
    limit: int = 80,
) -> Dict[str, Any]:
    """Detect pollution anomalies and extreme-risk episodes on real UCI Air Quality observations."""
    csv_path = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    if not csv_path.exists():
        csv_path = DATA_PROCESSED_DIR / "uci-air-quality" / "test.csv"
    if not csv_path.exists():
        return {"available": False, "status": "dataset_not_processed", "anomalies": []}

    df = pd.read_csv(csv_path)
    vals = df[target_col].astype(float)
    roll_mean = vals.rolling(24, min_periods=6).mean().bfill()
    roll_std = vals.rolling(24, min_periods=6).std().replace(0, np.nan).bfill().fillna(1.0)
    z_scores = (vals - roll_mean) / roll_std

    df["z_score"] = z_scores
    df["is_anomaly"] = z_scores.abs() >= z_threshold

    anomalies_df = df[df["is_anomaly"]].tail(limit)
    anomalies: List[Dict[str, Any]] = []
    for _, row in anomalies_df.iterrows():
        anomalies.append(
            {
                "timestamp": str(row.get("timestamp", "")),
                "co_gt": round(float(row[target_col]), 3),
                "no2_gt": round(float(row["NO2(GT)"]), 2) if "NO2(GT)" in row else None,
                "temp_c": round(float(row["T"]), 2) if "T" in row else None,
                "rh_pct": round(float(row["RH"]), 2) if "RH" in row else None,
                "z_score": round(float(row["z_score"]), 3),
                "risk_level": "HIGH" if abs(float(row["z_score"])) >= 3.5 else "ELEVATED",
            }
        )

    # Wind-free thermal inversion / stagnation proxy (low temp + high RH + high CO)
    stagnation_events = int(((df["T"] < 12.0) & (df["RH"] > 70.0) & (df[target_col] > 3.0)).sum()) if {"T", "RH"}.issubset(df.columns) else 0

    return {
        "available": True,
        "dataset": "UCI Air Quality (Milan, Italy — Held-out Test Window)",
        "provenance": "real",
        "target": target_col,
        "z_threshold": z_threshold,
        "total_observations": int(len(df)),
        "anomaly_count": int(df["is_anomaly"].sum()),
        "stagnation_risk_hours": stagnation_events,
        "anomalies": anomalies,
    }


def query_openaq_locations(limit: int = 5) -> Dict[str, Any]:
    """Ingestion adapter for public OpenAQ v3 API."""
    url = "https://api.openaq.org/v3/locations"
    try:
        resp = requests.get(url, params={"limit": min(max(1, limit), 10)}, timeout=6)
        if resp.status_code in (401, 403):
            return {
                "source": "OpenAQ v3",
                "provenance": "api_key_required",
                "available": False,
                "note": "OpenAQ v3 requires X-API-Key header for live queries.",
                "records": [],
            }
        resp.raise_for_status()
        data = resp.json()
        return {
            "source": "OpenAQ v3",
            "provenance": "real",
            "available": True,
            "records": data.get("results", []),
        }
    except Exception as exc:
        return {
            "source": "OpenAQ v3",
            "provenance": "unavailable",
            "available": False,
            "error": str(exc),
            "records": [],
        }


def query_openmeteo_era5_sample(lat: float = 45.4642, lon: float = 9.1900) -> Dict[str, Any]:
    """Ingestion adapter for public Open-Meteo ERA5 historical reanalysis archive (keyless)."""
    url = "https://archive-api.open-meteo.com/v1/archive"
    try:
        resp = requests.get(
            url,
            params={
                "latitude": lat,
                "longitude": lon,
                "start_date": "2024-01-01",
                "end_date": "2024-01-03",
                "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m",
            },
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
        hourly = data.get("hourly", {})
        times = hourly.get("time", [])[:24]
        rows = [
            {
                "time": times[i],
                "temp_c": hourly.get("temperature_2m", [None])[i],
                "rh_pct": hourly.get("relative_humidity_2m", [None])[i],
                "wind_speed_ms": hourly.get("wind_speed_10m", [None])[i],
                "wind_dir_deg": hourly.get("wind_direction_10m", [None])[i],
            }
            for i in range(len(times))
        ]
        return {
            "source": "Open-Meteo ERA5 Reanalysis Archive",
            "license": "CC BY 4.0 (ECMWF ERA5)",
            "provenance": "real",
            "available": True,
            "location": {"lat": lat, "lon": lon},
            "records": rows,
        }
    except Exception as exc:
        return {
            "source": "Open-Meteo ERA5 Reanalysis Archive",
            "provenance": "unavailable",
            "available": False,
            "error": str(exc),
            "records": [],
        }
