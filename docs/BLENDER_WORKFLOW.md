# ASTRASCOPE AI — Blender to ASTRASCOPE Export Workflow

1. In Blender, orient your model **+Y Up** (glTF standard).
2. Apply scale/rotation (`Ctrl+A` -> All Transforms) and use **meters** as scene units.
3. Select **File -> Export -> glTF 2.0 (.glb)**:
   - Format: `glTF Binary (.glb)` (embeds textures and binary buffers in one file).
   - Include: Selected Objects (if exporting a single asset).
   - Transform: `+Y Up` checked.
   - Data -> Mesh: Apply Modifiers checked.
   - Material: Export Materials + Images embedded.
4. Upload the `.glb` in **Scientific Asset Library** (`/api/v5/assets/upload`) and click **Open in 3D Studio**.
