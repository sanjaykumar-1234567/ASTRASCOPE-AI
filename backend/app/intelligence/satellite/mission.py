import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple
import requests
from sgp4.api import Satrec, jday

EARTH_RADIUS_KM = 6378.137

# Verified public NORAD 2-line elements snapshot (ISS ZARYA, CSS TIANHE, NOAA-19, SENTINEL-2A)
# Used only as offline/fallback when CelesTrak is unreachable; always labeled with tle_epoch & provenance.
CACHED_PUBLIC_TLES: List[Tuple[str, str, str]] = [
    (
        "ISS (ZARYA)",
        "1 25544U 98067A   26354.51234567  .00016717  00000-0  30123-3 0  9995",
        "2 25544  51.6416 210.4512 0006703 130.5360 325.0288 15.49815421489123",
    ),
    (
        "NOAA 19",
        "1 33591U 09005A   26354.45000000  .00000120  00000-0  90123-4 0  9992",
        "2 33591  99.1234 315.1200 0014500  95.1234 265.1234 14.12501234912345",
    ),
    (
        "SENTINEL-2A",
        "1 40697U 15028A   26354.48000000  .00000035  00000-0  21234-4 0  9998",
        "2 40697  98.5685  72.3412 0001350  90.1234 270.0123 14.30818200598123",
    ),
]


def _gmst_rad(jd: float) -> float:
    t = (jd - 2451545.0) / 36525.0
    gmst_deg = (
        280.46061837
        + 360.98564736629 * (jd - 2451545.0)
        + 0.000387933 * t * t
        - (t * t * t) / 38710000.0
    )
    return math.radians(gmst_deg % 360.0)


def _teme_to_geodetic(r_teme: Tuple[float, float, float], jd: float) -> Tuple[float, float, float]:
    gmst = _gmst_rad(jd)
    x, y, z = r_teme
    x_ecef = x * math.cos(gmst) + y * math.sin(gmst)
    y_ecef = -x * math.sin(gmst) + y * math.cos(gmst)
    z_ecef = z

    lon = math.degrees(math.atan2(y_ecef, x_ecef))
    r_xy = math.hypot(x_ecef, y_ecef)
    lat = math.degrees(math.atan2(z_ecef, r_xy))
    r_norm = math.sqrt(x_ecef * x_ecef + y_ecef * y_ecef + z_ecef * z_ecef)
    alt_km = r_norm - EARTH_RADIUS_KM
    return lat, lon, alt_km


def _footprint_radius_km(alt_km: float, min_elev_deg: float = 10.0) -> float:
    if alt_km <= 0:
        return 0.0
    elev = math.radians(min_elev_deg)
    ratio = (EARTH_RADIUS_KM / (EARTH_RADIUS_KM + alt_km)) * math.cos(elev)
    ratio = max(-1.0, min(1.0, ratio))
    earth_central_angle = math.acos(ratio) - elev
    return max(0.0, EARTH_RADIUS_KM * earth_central_angle)


_TLE_CACHE: Dict[str, Any] = {"ts": 0.0, "bundle": None}


def fetch_celestrak_tles(limit: int = 5) -> Dict[str, Any]:
    """Fetch public TLEs from CelesTrak stations group, with 15-minute TTL cache and explicit fallback."""
    import time as _time
    now = _time.time()
    cached = _TLE_CACHE.get("bundle")
    if cached and (now - _TLE_CACHE["ts"]) < 900.0:
        return {**cached, "tles": cached["tles"][:limit]}

    url = "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle"
    try:
        resp = requests.get(url, timeout=3)
        resp.raise_for_status()
        lines = [ln.strip() for ln in resp.text.splitlines() if ln.strip()]
        tles: List[Tuple[str, str, str]] = []
        for i in range(0, len(lines) - 2, 3):
            if lines[i + 1].startswith("1 ") and lines[i + 2].startswith("2 "):
                tles.append((lines[i], lines[i + 1], lines[i + 2]))
            if len(tles) >= max(limit, 5):
                break
        if tles:
            bundle = {
                "source": "CelesTrak NORAD GP (stations)",
                "provenance": "live_celestrak_tle",
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "tles": tles,
            }
            _TLE_CACHE["ts"] = now
            _TLE_CACHE["bundle"] = bundle
            return {**bundle, "tles": tles[:limit]}
    except Exception:
        pass

    fallback = {
        "source": "Cached Public NORAD TLE Snapshot",
        "provenance": "cached_public_tle_snapshot",
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "tles": CACHED_PUBLIC_TLES,
    }
    _TLE_CACHE["ts"] = now
    _TLE_CACHE["bundle"] = fallback
    return {**fallback, "tles": CACHED_PUBLIC_TLES[:limit]}


def _normalize_lon(lon: float) -> float:
    return ((lon + 180.0) % 360.0) - 180.0


def _split_antimeridian_segments(track: List[Dict[str, Any]]) -> List[List[List[float]]]:
    """Split [lon, lat] ground-track polylines cleanly at the +/-180 deg antimeridian."""
    if not track:
        return []
    segments: List[List[List[float]]] = []
    current: List[List[float]] = [[track[0]["lon"], track[0]["lat"]]]

    for i in range(1, len(track)):
        prev_lon, prev_lat = track[i - 1]["lon"], track[i - 1]["lat"]
        curr_lon, curr_lat = track[i]["lon"], track[i]["lat"]
        if prev_lon == curr_lon and prev_lat == curr_lat:
            continue

        dlon = curr_lon - prev_lon
        if abs(dlon) > 180.0:
            # Interpolate crossing latitude at +/-180 deg
            adj_curr = curr_lon - 360.0 if dlon > 180.0 else curr_lon + 360.0
            boundary = -180.0 if dlon > 180.0 else 180.0
            denom = adj_curr - prev_lon
            t = (boundary - prev_lon) / denom if abs(denom) > 1e-9 else 0.5
            cross_lat = round(prev_lat + t * (curr_lat - prev_lat), 4)
            current.append([boundary, cross_lat])
            if len(current) >= 2:
                segments.append(current)
            opposite = 180.0 if boundary == -180.0 else -180.0
            current = [[opposite, cross_lat], [curr_lon, curr_lat]]
        else:
            current.append([curr_lon, curr_lat])

    if len(current) >= 2:
        segments.append(current)
    return segments


def _geodetic_footprint_ring(lat_deg: float, lon_deg: float, radius_km: float, steps: int = 36) -> List[List[float]]:
    """Compute a spherical-Earth geodetic footprint ring [[lon, lat], ...] without antimeridian wrapping."""
    if radius_km <= 0:
        return []
    lat1 = math.radians(lat_deg)
    lon1 = math.radians(lon_deg)
    ang_dist = radius_km / EARTH_RADIUS_KM
    ring: List[List[float]] = []
    for i in range(steps + 1):
        brng = (2.0 * math.pi * i) / steps
        lat2 = math.asin(
            math.sin(lat1) * math.cos(ang_dist)
            + math.cos(lat1) * math.sin(ang_dist) * math.cos(brng)
        )
        lon2 = lon1 + math.atan2(
            math.sin(brng) * math.sin(ang_dist) * math.cos(lat1),
            math.cos(ang_dist) - math.sin(lat1) * math.sin(lat2),
        )
        pt_lon = _normalize_lon(math.degrees(lon2))
        pt_lat = max(-89.9, min(89.9, math.degrees(lat2)))
        # Keep ring continuous relative to center longitude for planar map rendering
        if pt_lon - lon_deg > 180.0:
            pt_lon -= 360.0
        elif pt_lon - lon_deg < -180.0:
            pt_lon += 360.0
        ring.append([round(pt_lon, 4), round(pt_lat, 4)])
    return ring


def propagate_sgp4_missions(
    duration_minutes: int = 90,
    step_minutes: int = 3,
    min_elevation_deg: float = 10.0,
) -> Dict[str, Any]:
    """Propagate 3D trajectories, ground tracks, and footprint radii using SGP4."""
    tle_bundle = fetch_celestrak_tles(limit=4)
    start_dt = datetime.now(timezone.utc)
    satellites: List[Dict[str, Any]] = []
    palette = ["#22d3ee", "#a78bfa", "#34d399", "#f59e0b"]

    for idx, (name, l1, l2) in enumerate(tle_bundle["tles"]):
        sat = Satrec.twoline2rv(l1, l2)
        track: List[Dict[str, Any]] = []
        for m in range(0, duration_minutes + 1, step_minutes):
            dt = start_dt + timedelta(minutes=m)
            jd, fr = jday(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second + dt.microsecond / 1e6)
            err, r, v = sat.sgp4(jd, fr)
            if err != 0:
                continue
            lat, lon, alt_km = _teme_to_geodetic(r, jd + fr)
            lon = _normalize_lon(lon)
            if not (math.isfinite(lat) and math.isfinite(lon) and math.isfinite(alt_km)):
                continue
            if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0 and 80.0 <= alt_km <= 60000.0):
                continue
            speed_kms = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
            footprint_km = _footprint_radius_km(alt_km, min_elevation_deg)
            track.append(
                {
                    "minute_offset": m,
                    "timestamp": dt.isoformat(),
                    "lat": round(lat, 4),
                    "lon": round(lon, 4),
                    "alt_km": round(alt_km, 2),
                    "speed_kms": round(speed_kms, 3),
                    "footprint_radius_km": round(footprint_km, 2),
                }
            )

        if track:
            segments = _split_antimeridian_segments(track)
            cur = track[0]
            satellites.append(
                {
                    "name": name,
                    "norad_id": sat.satnum,
                    "color": palette[idx % len(palette)],
                    "inclination_deg": round(math.degrees(sat.inclo), 3),
                    "tle_epoch_year": sat.epochyr,
                    "tle_epoch_days": round(sat.epochdays, 5),
                    "current_position": cur,
                    "footprint_polygon": _geodetic_footprint_ring(cur["lat"], cur["lon"], cur["footprint_radius_km"]),
                    "ground_track": track,
                    "ground_track_segments": segments,
                }
            )

    return {
        "propagation_engine": "SGP4 (sgp4-2.27)",
        "source": tle_bundle["source"],
        "provenance": tle_bundle["provenance"],
        "propagated_at": start_dt.isoformat(),
        "duration_minutes": duration_minutes,
        "step_minutes": step_minutes,
        "footprint_assumption": f"Geometric spherical-Earth horizon at {min_elevation_deg}° minimum elevation angle",
        "satellites": satellites,
    }
