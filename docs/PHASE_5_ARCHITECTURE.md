# ASTRASCOPE AI — Phase 5 Architecture (3D Scientific Model Studio)

Phase 5 extends ASTRASCOPE AI with a 3D Scientific Model Studio, Asset Library, Procedural Generator, and 4 domain 3D laboratories while preserving all Phase 1–4 modules, checkpoints, and lazy-loaded bundle architecture.

## Backend (`backend/app/`)
- **ORM Entities (`models/entities.py`)**: `ScientificAsset`, `SceneConfiguration`, `ProceduralModelConfig` stored in `astrascope.db`.
- **3D Asset Validator (`services/asset_validator.py`)**: Binary/JSON/text inspection for `.glb` (`glTF` v2 header + JSON chunk + accessors), `.gltf`, `.obj`, and `.stl` (binary & ASCII), extracting mesh/vertex/triangle counts, bounding boxes, and missing-buffer warnings.
- **API (`api/phase5_routes.py`, `/api/v5/*`)**: Safe upload with unique `asset_uid` storage (`data/assets_3d/`), file serving, validation, deletion, scene & procedural config persistence, and NASA 3D Resources catalog.

## Frontend (`frontend/src/modules/`)
7 lazy-loaded, error-boundary-wrapped modules:
1. `ModelStudioView.tsx` (`3D Model Studio`) — R3F viewport, `GLTFLoader`/`OBJLoader`/`STLLoader`, transforms, lighting, wireframe, grid/axes, scene persistence.
2. `AssetLibraryView.tsx` (`Scientific Asset Library`) — Upload, validate, search/filter, delete, NASA 3D catalog, open-in-studio handoff.
3. `ProceduralGeneratorView.tsx` (`Procedural Generator`) — Seed-reproducible 3D geometry + `GLTFExporter` binary `.glb` export.
4. `PlanetaryModelsView.tsx` (`Planetary Model Explorer`) — 10 bodies (Sun, Moon, 8 planets) with NASA/JPL physical parameters.
5. `SolarSystemView.tsx` (`Solar System Explorer`) — Scientific Log-AU vs Educational (Not to Scale) modes.
6. `SpacecraftExplorerView.tsx` (`Spacecraft Explorer`) — 5 multi-part procedural spacecraft + SGP4 tracking connection.
7. `Atmospheric3DLabView.tsx` (`Atmospheric 3D Lab`) — Multi-shell 3D atmosphere + real UCI Air Quality anomaly summary.
