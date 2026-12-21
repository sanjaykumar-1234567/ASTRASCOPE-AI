# ASTRASCOPE AI — Phase 5 API Documentation (`/api/v5`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v5/assets/categories` | Returns the 10 scientific asset categories and supported formats |
| `GET` | `/api/v5/assets` | Lists uploaded assets (optional `?category=` and `?q=` filters) |
| `POST` | `/api/v5/assets/upload` | Multipart upload + binary/JSON/text validation + SHA-256 + SQLite persistence |
| `GET` | `/api/v5/assets/{asset_uid}` | Returns full metadata and validation details |
| `GET` | `/api/v5/assets/{asset_uid}/file` | Serves the stored 3D binary/text file for `GLTFLoader`/`OBJLoader`/`STLLoader` |
| `POST` | `/api/v5/assets/{asset_uid}/validate` | Re-runs 3D structure validation |
| `DELETE` | `/api/v5/assets/{asset_uid}` | Deletes asset file and DB record |
| `GET` / `POST` | `/api/v5/scenes` | Lists and persists 3D Model Studio scene configurations |
| `GET` / `POST` | `/api/v5/procedural/configs` | Lists and persists procedural generator seed/parameter configs |
| `GET` | `/api/v5/external/catalog` | Returns documented NASA 3D Resources catalog & Blender export guidance |
