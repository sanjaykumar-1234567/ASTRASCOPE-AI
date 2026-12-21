import json
import struct
from pathlib import Path
from typing import Any, Dict, List

SUPPORTED_3D_FORMATS = {"glb", "gltf", "obj", "stl"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


def _validate_gltf_dict(doc: Dict[str, Any], is_glb: bool) -> Dict[str, Any]:
    warnings: List[str] = []
    meshes = doc.get("meshes", [])
    materials = doc.get("materials", [])
    textures = doc.get("textures", [])
    accessors = doc.get("accessors", [])
    buffers = doc.get("buffers", [])

    vertex_count = 0
    triangle_count = 0
    bbox_min = [float("inf"), float("inf"), float("inf")]
    bbox_max = [float("-inf"), float("-inf"), float("-inf")]

    for mesh in meshes:
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            if pos_idx is not None and 0 <= pos_idx < len(accessors):
                acc = accessors[pos_idx]
                cnt = int(acc.get("count", 0))
                vertex_count += cnt
                if "min" in acc and "max" in acc and len(acc["min"]) == 3 and len(acc["max"]) == 3:
                    for i in range(3):
                        bbox_min[i] = min(bbox_min[i], float(acc["min"][i]))
                        bbox_max[i] = max(bbox_max[i], float(acc["max"][i]))
            idx_acc_id = prim.get("indices")
            if idx_acc_id is not None and 0 <= idx_acc_id < len(accessors):
                triangle_count += int(accessors[idx_acc_id].get("count", 0)) // 3
            elif pos_idx is not None and 0 <= pos_idx < len(accessors):
                triangle_count += int(accessors[pos_idx].get("count", 0)) // 3

    for buf in buffers:
        uri = buf.get("uri")
        if uri and not uri.startswith("data:"):
            warnings.append(f"External buffer URI '{uri}' is not embedded; standalone upload may be incomplete.")

    for img in doc.get("images", []):
        uri = img.get("uri")
        if uri and not uri.startswith("data:"):
            warnings.append(f"External texture URI '{uri}' is not embedded.")

    if len(meshes) == 0 or vertex_count == 0:
        return {
            "status": "invalid",
            "format": "glb" if is_glb else "gltf",
            "mesh_count": len(meshes),
            "vertex_count": vertex_count,
            "triangle_count": triangle_count,
            "material_count": len(materials),
            "texture_count": len(textures),
            "bounding_box": None,
            "warnings": warnings + ["Empty geometry: no meshes or vertices found."],
        }

    bbox = (
        {"min": [round(x, 4) for x in bbox_min], "max": [round(x, 4) for x in bbox_max]}
        if bbox_min[0] != float("inf")
        else None
    )
    if len(materials) == 0:
        warnings.append("No materials defined; viewer will apply default material.")

    return {
        "status": "valid_with_warnings" if warnings else "valid",
        "format": "glb" if is_glb else "gltf",
        "gltf_version": doc.get("asset", {}).get("version", "unknown"),
        "mesh_count": len(meshes),
        "vertex_count": vertex_count,
        "triangle_count": triangle_count,
        "material_count": len(materials),
        "texture_count": len(textures),
        "bounding_box": bbox,
        "warnings": warnings,
    }


def validate_3d_asset(filepath: Path, ext: str) -> Dict[str, Any]:
    """Validate actual binary/text structure of GLB, GLTF, OBJ, or STL files."""
    fmt = ext.lower().lstrip(".")
    if fmt not in SUPPORTED_3D_FORMATS:
        return {"status": "invalid", "format": fmt, "warnings": [f"Unsupported format: .{fmt}"]}

    raw = filepath.read_bytes()
    if len(raw) == 0:
        return {"status": "invalid", "format": fmt, "warnings": ["File is empty (0 bytes)."]}

    if fmt == "glb":
        if len(raw) < 20 or raw[:4] != b"glTF":
            return {"status": "invalid", "format": "glb", "warnings": ["Invalid GLB magic header (expected 'glTF')."]}
        version, total_len = struct.unpack("<II", raw[4:12])
        if version != 2:
            return {"status": "invalid", "format": "glb", "warnings": [f"Unsupported GLB version {version} (expected 2)."]}
        if total_len > len(raw):
            return {"status": "invalid", "format": "glb", "warnings": ["Truncated GLB file."]}
        chunk_len, chunk_type = struct.unpack("<II", raw[12:20])
        if chunk_type != 0x4E4F534A or 20 + chunk_len > len(raw):
            return {"status": "invalid", "format": "glb", "warnings": ["Missing or invalid GLB JSON chunk."]}
        doc = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))
        return _validate_gltf_dict(doc, is_glb=True)

    if fmt == "gltf":
        try:
            doc = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            return {"status": "invalid", "format": "gltf", "warnings": [f"Invalid GLTF JSON: {exc}"]}
        return _validate_gltf_dict(doc, is_glb=False)

    if fmt == "obj":
        text = raw.decode("utf-8", errors="ignore")
        verts = 0
        tris = 0
        mats = set()
        bmin = [float("inf"), float("inf"), float("inf")]
        bmax = [float("-inf"), float("-inf"), float("-inf")]
        for line in text.splitlines():
            s = line.strip()
            if s.startswith("v "):
                parts = s.split()
                if len(parts) >= 4:
                    verts += 1
                    for i in range(3):
                        val = float(parts[i + 1])
                        bmin[i] = min(bmin[i], val)
                        bmax[i] = max(bmax[i], val)
            elif s.startswith("f "):
                parts = s.split()[1:]
                if len(parts) >= 3:
                    tris += len(parts) - 2
            elif s.startswith("usemtl "):
                mats.add(s[7:].strip())
        if verts == 0:
            return {"status": "invalid", "format": "obj", "vertex_count": 0, "triangle_count": 0, "warnings": ["No vertices found in OBJ."]}
        return {
            "status": "valid",
            "format": "obj",
            "mesh_count": 1,
            "vertex_count": verts,
            "triangle_count": tris,
            "material_count": len(mats),
            "texture_count": 0,
            "bounding_box": {"min": [round(x, 4) for x in bmin], "max": [round(x, 4) for x in bmax]},
            "warnings": [],
        }

    # STL (binary or ASCII)
    if len(raw) >= 84 and not raw[:5].lower().startswith(b"solid"):
        tri_count = struct.unpack("<I", raw[80:84])[0]
        expected_len = 84 + tri_count * 50
        if expected_len != len(raw) or tri_count == 0:
            return {"status": "invalid", "format": "stl", "warnings": ["Invalid binary STL triangle count or size."]}
        return {
            "status": "valid",
            "format": "stl",
            "mesh_count": 1,
            "vertex_count": tri_count * 3,
            "triangle_count": tri_count,
            "material_count": 0,
            "texture_count": 0,
            "bounding_box": None,
            "warnings": ["STL format has no embedded materials or textures."],
        }
    text = raw.decode("utf-8", errors="ignore")
    tris = text.count("facet normal")
    if tris == 0:
        return {"status": "invalid", "format": "stl", "warnings": ["No facets found in ASCII STL."]}
    return {
        "status": "valid_with_warnings",
        "format": "stl",
        "mesh_count": 1,
        "vertex_count": tris * 3,
        "triangle_count": tris,
        "material_count": 0,
        "texture_count": 0,
        "bounding_box": None,
        "warnings": ["STL format has no embedded materials or textures."],
    }
