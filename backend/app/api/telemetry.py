import asyncio
import json
import uuid
from collections import deque
from datetime import datetime, timezone
from typing import Any, Deque, Dict, List, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import pandas as pd

from app.intelligence.datasets.catalog import DATA_PROCESSED_DIR

PROVENANCE_VALUES = {"real", "historical_replay", "model_generated", "synthetic_demo"}


class TelemetryHub:
    """In-memory WebSocket broadcast hub with event history and deduplication."""

    def __init__(self, max_history: int = 100):
        self.connections: Set[WebSocket] = set()
        self.history: Deque[Dict[str, Any]] = deque(maxlen=max_history)
        self.seen_ids: Deque[str] = deque(maxlen=500)

    def build_event(
        self,
        *,
        domain: str,
        event_type: str,
        source: str,
        provenance: str,
        payload: Dict[str, Any],
        event_id: str | None = None,
    ) -> Dict[str, Any]:
        if provenance not in PROVENANCE_VALUES:
            raise ValueError(f"Invalid provenance '{provenance}'. Must be one of {PROVENANCE_VALUES}")
        eid = event_id or str(uuid.uuid4())[:12]
        return {
            "event_id": eid,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "domain": domain,
            "event_type": event_type,
            "source": source,
            "provenance": provenance,
            "payload": payload,
        }

    async def broadcast(self, event: Dict[str, Any]) -> bool:
        eid = event.get("event_id")
        if eid and eid in self.seen_ids:
            return False
        if eid:
            self.seen_ids.append(eid)
        self.history.append(event)

        dead: List[WebSocket] = []
        for ws in list(self.connections):
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.connections.discard(ws)
        return True


telemetry_hub = TelemetryHub()
telemetry_ws_router = APIRouter(tags=["websocket-telemetry"])


async def stream_historical_uci_replay(limit: int = 15, interval_sec: float = 0.4) -> int:
    """Replay stored historical UCI Air Quality test observations over WebSocket."""
    csv_path = DATA_PROCESSED_DIR / "uci-air-quality-causal" / "test.csv"
    if not csv_path.exists():
        csv_path = DATA_PROCESSED_DIR / "uci-air-quality" / "test.csv"
    if not csv_path.exists():
        return 0

    df = pd.read_csv(csv_path).head(limit)
    sent = 0
    for _, row in df.iterrows():
        event = telemetry_hub.build_event(
            domain="atmospheric",
            event_type="atmospheric_observation",
            source="UCI Air Quality Historical Archive (Milan, Italy)",
            provenance="historical_replay",
            payload={
                "observation_timestamp": str(row.get("timestamp", "")),
                "CO_GT": round(float(row["CO(GT)"]), 3) if "CO(GT)" in row else None,
                "NO2_GT": round(float(row["NO2(GT)"]), 3) if "NO2(GT)" in row else None,
                "T_C": round(float(row["T"]), 2) if "T" in row else None,
                "RH_pct": round(float(row["RH"]), 2) if "RH" in row else None,
            },
        )
        await telemetry_hub.broadcast(event)
        sent += 1
        await asyncio.sleep(interval_sec)
    return sent


@telemetry_ws_router.websocket("/ws/telemetry")
async def telemetry_websocket(websocket: WebSocket) -> None:
    await websocket.accept()
    telemetry_hub.connections.add(websocket)
    ack = telemetry_hub.build_event(
        domain="system",
        event_type="system_status",
        source="ASTRASCOPE Telemetry Hub",
        provenance="real",
        payload={
            "type": "connection_ack",
            "message": "Connected to ASTRASCOPE Phase 3 Scientific Telemetry Hub.",
            "history_count": len(telemetry_hub.history),
        },
    )
    # Also keep Phase 1 'type' field at top-level for backward compatibility
    ack["type"] = "connection_ack"
    await websocket.send_json(ack)

    try:
        while True:
            raw = await websocket.receive_text()
            if raw == "ping":
                await websocket.send_json(
                    {
                        "type": "echo_ack",
                        "received": raw,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                )
                continue
            try:
                msg = json.loads(raw)
                action = msg.get("action")
                if action == "start_replay":
                    limit = min(int(msg.get("limit", 12)), 40)
                    asyncio.create_task(stream_historical_uci_replay(limit=limit, interval_sec=0.35))
                elif action == "history":
                    await websocket.send_json({"type": "history", "events": list(telemetry_hub.history)})
                else:
                    await websocket.send_json({"type": "ack", "received": msg})
            except json.JSONDecodeError:
                await websocket.send_json({"type": "echo_ack", "received": raw})
    except WebSocketDisconnect:
        telemetry_hub.connections.discard(websocket)
