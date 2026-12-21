import math
from typing import Any, Dict, List

from app.experiments.tracker import list_experiment_details
from app.intelligence.atmospheric.anomalies import detect_air_quality_anomalies
from app.intelligence.satellite.mission import propagate_sgp4_missions


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def build_cross_domain_knowledge_graph() -> Dict[str, Any]:
    """Build provenance-aware scientific event feed and cross-domain correlation graph."""
    events: List[Dict[str, Any]] = []

    # 1. Atmospheric real anomalies (UCI Air Quality — Milan, Italy)
    atmo = detect_air_quality_anomalies(limit=6)
    for idx, anom in enumerate(atmo.get("anomalies", [])[:4]):
        events.append(
            {
                "event_id": f"evt-atmo-{idx}",
                "domain": "atmospheric",
                "location": {"name": "Milan Station (UCI)", "lat": 45.4642, "lon": 9.1900},
                "observation_time": anom["timestamp"],
                "source": "UCI Air Quality (ID 360)",
                "provenance": "REAL OBSERVATION",
                "variables": {"CO_GT": anom["co_gt"], "NO2_GT": anom["no2_gt"], "T_C": anom["temp_c"]},
                "prediction": {"z_score": anom["z_score"], "risk_level": anom["risk_level"]},
                "confidence": min(0.99, round(abs(anom["z_score"]) / 5.0, 2)),
            }
        )

    # 2. Atmospheric & Planetary model experiment events
    runs = list_experiment_details()
    for r in runs[:4]:
        events.append(
            {
                "event_id": f"evt-exp-{r['run_key']}",
                "domain": r["domain"],
                "location": None,
                "observation_time": r["timestamp"],
                "source": r["architecture"],
                "provenance": "TRAINED MODEL PREDICTION",
                "variables": {"dataset": r.get("dataset_slug")},
                "prediction": {
                    k: v for k, v in r.get("metrics", {}).items()
                    if k not in {"confusion_matrix", "per_class", "class_names"}
                },
                "confidence": r.get("metrics", {}).get("r2") or r.get("metrics", {}).get("accuracy") or 0.0,
            }
        )

    # 3. Satellite SGP4 propagation events
    missions = propagate_sgp4_missions(duration_minutes=30, step_minutes=10)
    for sat in missions.get("satellites", [])[:3]:
        pos = sat["current_position"]
        events.append(
            {
                "event_id": f"evt-sat-{sat['norad_id']}",
                "domain": "planetary",
                "location": {"name": sat["name"], "lat": pos["lat"], "lon": pos["lon"]},
                "observation_time": pos["timestamp"],
                "source": missions["source"],
                "provenance": "MODEL-GENERATED (SGP4)",
                "variables": {"alt_km": pos["alt_km"], "speed_kms": pos["speed_kms"]},
                "prediction": {"footprint_radius_km": pos["footprint_radius_km"]},
                "confidence": 0.95,
            }
        )

    # Build graph edges (spatial proximity or shared domain-dataset lineage)
    edges: List[Dict[str, Any]] = []
    for i in range(len(events)):
        for j in range(i + 1, len(events)):
            e1, e2 = events[i], events[j]
            if e1["domain"] == e2["domain"] and e1["provenance"] != e2["provenance"]:
                edges.append(
                    {
                        "source": e1["event_id"],
                        "target": e2["event_id"],
                        "relationship": "domain_model_lineage",
                        "evidence": f"Shared {e1['domain']} domain context",
                        "weight": 0.7,
                        "causal_claim": False,
                    }
                )
            elif e1["location"] and e2["location"]:
                dist = _haversine_km(
                    e1["location"]["lat"],
                    e1["location"]["lon"],
                    e2["location"]["lat"],
                    e2["location"]["lon"],
                )
                if dist < 2500.0:
                    edges.append(
                        {
                            "source": e1["event_id"],
                            "target": e2["event_id"],
                            "relationship": "spatial_proximity",
                            "evidence": f"{round(dist, 1)} km separation (non-causal spatial association)",
                            "weight": round(max(0.1, 1.0 - dist / 2500.0), 3),
                            "causal_claim": False,
                        }
                    )

    # Degree centrality analytics
    degree: Dict[str, int] = {e["event_id"]: 0 for e in events}
    for ed in edges:
        degree[ed["source"]] = degree.get(ed["source"], 0) + 1
        degree[ed["target"]] = degree.get(ed["target"], 0) + 1

    nodes = [
        {
            "id": e["event_id"],
            "label": e["source"],
            "domain": e["domain"],
            "provenance": e["provenance"],
            "degree": degree.get(e["event_id"], 0),
        }
        for e in events
    ]

    from app.intelligence.cross_domain.phase10_fusion import run_spatiotemporal_evidence_fusion

    return {
        "events": events,
        "graph": {
            "nodes": nodes,
            "edges": edges,
            "node_count": len(nodes),
            "edge_count": len(edges),
        },
        "evidence_fusion": run_spatiotemporal_evidence_fusion(),
        "scientific_disclaimer": (
            "Graph edges represent temporal, spatial, or lineage associations only. "
            "No causal relationships are inferred from simple correlations."
        ),
    }
