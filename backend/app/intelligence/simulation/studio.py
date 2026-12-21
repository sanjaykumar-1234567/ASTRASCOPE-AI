import math
from typing import Any, Dict, List
import numpy as np


def run_scientific_simulation(
    scenario: str,
    wind_speed: float = 12.0,
    wind_direction_deg: float = 45.0,
    moisture_or_roughness: float = 0.35,
    intensity: float = 1.0,
    steps: int = 12,
) -> Dict[str, Any]:
    """Run simplified 20x20 spatial scenario simulation with explicit provenance and assumptions."""
    size = 20
    grid = np.zeros((size, size), dtype=np.float32)
    cx, cy = size // 2, size // 2
    rad = math.radians(wind_direction_deg)
    wx, wy = math.cos(rad), math.sin(rad)

    timeline: List[Dict[str, Any]] = []
    for t in range(1, steps + 1):
        for y in range(size):
            for x in range(size):
                dx, dy = x - cx, y - cy
                dist = math.hypot(dx, dy) + 1e-6
                if scenario == "wildfire_spread":
                    align = max(0.2, 1.0 + 0.6 * ((dx * wx + dy * wy) / dist) * (wind_speed / 20.0))
                    radius = (t * 0.65 * align * intensity) / max(0.2, moisture_or_roughness + 0.3)
                    val = max(0.0, 1.0 - dist / max(0.5, radius))
                elif scenario == "flood_extent":
                    radius = t * 0.75 * intensity * (1.2 - 0.5 * moisture_or_roughness)
                    val = max(0.0, 1.0 - dist / max(0.5, radius))
                elif scenario == "pollution_dispersion":
                    # Gaussian-like downwind plume
                    along = dx * wx + dy * wy
                    perp = abs(-dx * wy + dy * wx)
                    if along >= -1.0:
                        sigma = 1.2 + 0.35 * max(0.0, along) + 0.1 * t
                        val = intensity * math.exp(-(perp ** 2) / (2 * sigma ** 2)) * math.exp(-max(0.0, along) / (4.0 + wind_speed * 0.4))
                    else:
                        val = 0.0
                else:  # vegetation_change
                    radius = t * 0.55 * intensity
                    val = max(0.0, (1.0 - dist / max(0.5, radius)) * (1.0 - moisture_or_roughness * 0.4))

                grid[y, x] = round(min(1.0, max(float(grid[y, x]), val)), 4)

        affected_cells = int(np.sum(grid > 0.25))
        timeline.append(
            {
                "step": t,
                "affected_cells": affected_cells,
                "mean_intensity": round(float(np.mean(grid)), 4),
            }
        )

    assumptions = {
        "wildfire_spread": "Simplified 2D elliptical wind-driven spread proxy; omits fuel-type maps, spotting, and 3D terrain slope.",
        "flood_extent": "Simplified radial inundation proxy; omits DEM flow routing, Manning roughness, and drainage networks.",
        "pollution_dispersion": "2D steady-wind Gaussian-like dispersion proxy; omits atmospheric stability classes and boundary-layer height.",
        "vegetation_change": "Simplified spatial stress-propagation scenario; not a calibrated biophysical canopy model.",
    }

    return {
        "scenario": scenario,
        "provenance": "SIMPLIFIED SCENARIO",
        "disclaimer": "Illustrative parameter-driven scenario, NOT a validated physical forecast or live observation.",
        "parameters": {
            "wind_speed": wind_speed,
            "wind_direction_deg": wind_direction_deg,
            "moisture_or_roughness": moisture_or_roughness,
            "intensity": intensity,
            "steps": steps,
        },
        "assumptions": assumptions.get(scenario, assumptions["vegetation_change"]),
        "grid_size": size,
        "grid": grid.round(3).tolist(),
        "timeline": timeline,
    }
