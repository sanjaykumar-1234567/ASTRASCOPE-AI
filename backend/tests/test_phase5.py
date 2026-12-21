import json
import struct
from fastapi.testclient import TestClient

from app.main import app


def make_minimal_valid_glb() -> bytes:
    """Construct a minimal valid GLB v2 binary with 1 triangle (3 vertices)."""
    # 3 vertices * 3 floats (vec3) = 36 bytes
    positions = struct.pack("<9f", 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0)
    gltf = {
        "asset": {"version": "2.0"},
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "buffers": [{"byteLength": len(positions)}],
        "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(positions)}],
        "accessors": [
            {
                "bufferView": 0,
                "componentType": 5126,
                "count": 3,
                "type": "VEC3",
                "min": [0.0, 0.0, 0.0],
                "max": [1.0, 1.0, 0.0],
            }
        ],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    bin_bytes = positions
    while len(bin_bytes) % 4 != 0:
        bin_bytes += b"\x00"

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_bytes), 0x004E4942) + bin_bytes
    return header + json_chunk + bin_chunk


def test_phase5_asset_upload_validation_duplicate_and_delete():
    glb_bytes = make_minimal_valid_glb()
    with TestClient(app) as client:
        # Invalid format rejected
        bad = client.post(
            "/api/v5/assets/upload",
            files={"file": ("bad.exe", b"not3d", "application/octet-stream")},
            data={"name": "Bad File"},
        )
        assert bad.status_code == 400

        # Invalid GLB rejected
        bad_glb = client.post(
            "/api/v5/assets/upload",
            files={"file": ("broken.glb", b"not-gltf-magic", "model/gltf-binary")},
            data={"name": "Broken GLB"},
        )
        assert bad_glb.status_code == 422

        # Upload valid GLB twice with same filename -> unique UIDs, no overwrite
        r1 = client.post(
            "/api/v5/assets/upload",
            files={"file": ("tri.glb", glb_bytes, "model/gltf-binary")},
            data={"name": "Test Triangle 1", "category": "Scientific Structures", "license_name": "MIT"},
        )
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["validation"]["vertex_count"] == 3
        assert d1["validation"]["triangle_count"] == 1

        r2 = client.post(
            "/api/v5/assets/upload",
            files={"file": ("tri.glb", glb_bytes, "model/gltf-binary")},
            data={"name": "Test Triangle 2", "category": "Scientific Structures"},
        )
        assert r2.status_code == 200
        d2 = r2.json()
        assert d1["asset_uid"] != d2["asset_uid"]

        # Serve file back
        f_resp = client.get(f"/api/v5/assets/{d1['asset_uid']}/file")
        assert f_resp.status_code == 200
        assert f_resp.content[:4] == b"glTF"

        # Clean up test uploads
        assert client.delete(f"/api/v5/assets/{d1['asset_uid']}").status_code == 200
        assert client.delete(f"/api/v5/assets/{d2['asset_uid']}").status_code == 200


def test_phase5_scenes_procedural_and_catalog():
    with TestClient(app) as client:
        sc = client.post(
            "/api/v5/scenes",
            json={"name": "Test Scene", "description": "Smoke", "config": {"wireframe": True}},
        )
        assert sc.status_code == 200
        assert sc.json()["name"] == "Test Scene"

        pr = client.post(
            "/api/v5/procedural/configs",
            json={"name": "Spiral Seed 42", "generator_type": "galaxy", "seed": 42, "parameters": {"arms": 4}},
        )
        assert pr.status_code == 200
        assert pr.json()["seed"] == 42

        cat = client.get("/api/v5/external/catalog")
        assert cat.status_code == 200
        assert len(cat.json()["sources"]) >= 2
