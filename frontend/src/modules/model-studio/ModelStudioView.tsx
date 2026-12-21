import React, { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { Box, Eye, EyeOff, Maximize2, Minimize2, RotateCcw, Save } from 'lucide-react';
import { astrascopeApi, BACKEND_ORIGIN } from '../../services/api';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';

interface LoadedAssetMeshProps {
  fileUrl: string;
  format: string;
  wireframe: boolean;
  onStats?: (stats: { meshes: number }) => void;
}

const LoadedAssetMesh: React.FC<LoadedAssetMeshProps> = ({ fileUrl, format, wireframe, onStats }) => {
  const [object3d, setObject3d] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let active = true;
    const fullUrl = fileUrl.startsWith('http') ? fileUrl : `${BACKEND_ORIGIN}${fileUrl}`;
    const fmt = format.toLowerCase();

    const applyWireframe = (obj: THREE.Object3D) => {
      let count = 0;
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          count += 1;
          const m = child as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => {
              if ('wireframe' in mat) (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
            });
          } else if (m.material && 'wireframe' in m.material) {
            (m.material as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        }
      });
      onStats?.({ meshes: count });
    };

    if (fmt === 'glb' || fmt === 'gltf') {
      new GLTFLoader().load(
        fullUrl,
        (gltf) => {
          if (!active) return;
          applyWireframe(gltf.scene);
          setObject3d(gltf.scene);
        },
        undefined,
        () => active && setObject3d(null)
      );
    } else if (fmt === 'obj') {
      new OBJLoader().load(
        fullUrl,
        (obj) => {
          if (!active) return;
          applyWireframe(obj);
          setObject3d(obj);
        },
        undefined,
        () => active && setObject3d(null)
      );
    } else if (fmt === 'stl') {
      new STLLoader().load(
        fullUrl,
        (geom) => {
          if (!active) return;
          const mat = new THREE.MeshStandardMaterial({ color: '#38bdf8', wireframe });
          const mesh = new THREE.Mesh(geom, mat);
          onStats?.({ meshes: 1 });
          setObject3d(mesh);
        },
        undefined,
        () => active && setObject3d(null)
      );
    }

    return () => {
      active = false;
    };
  }, [fileUrl, format]);

  useEffect(() => {
    if (!object3d) return;
    object3d.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        if (m.material && 'wireframe' in m.material) {
          (m.material as THREE.MeshStandardMaterial).wireframe = wireframe;
        }
      }
    });
  }, [object3d, wireframe]);

  if (!object3d) return null;
  return <primitive object={object3d} />;
};

interface ModelStudioViewProps {
  initialAssetUid?: string | null;
}

export const ModelStudioView: React.FC<ModelStudioViewProps> = ({ initialAssetUid }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<any | null>(null);
  const [scenes, setScenes] = useState<any[]>([]);
  const [sceneName, setSceneName] = useState('Scientific Scene 1');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Real scene & transform controls
  const [visible, setVisible] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [lightIntensity, setLightIntensity] = useState(1.4);
  const [bgColor, setBgColor] = useState('#040814');
  const [pos, setPos] = useState<[number, number, number]>([0, 0, 0]);
  const [rotDeg, setRotDeg] = useState<[number, number, number]>([0, 0, 0]);
  const [scale, setScale] = useState(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    astrascopeApi.listAssetsV5().then((list) => {
      setAssets(list);
      if (initialAssetUid) {
        const found = list.find((a) => a.asset_uid === initialAssetUid);
        if (found) setSelectedAsset(found);
      }
    }).catch(() => undefined);
    astrascopeApi.listScenesV5().then(setScenes).catch(() => undefined);
  }, [initialAssetUid]);

  const resetTransforms = () => {
    setPos([0, 0, 0]);
    setRotDeg([0, 0, 0]);
    setScale(1.0);
    setWireframe(false);
    setVisible(true);
  };

  const handleSaveScene = async () => {
    setSaveMsg('Saving scene...');
    try {
      await astrascopeApi.saveSceneV5({
        name: sceneName,
        config: {
          asset_uid: selectedAsset?.asset_uid || null,
          pos,
          rotDeg,
          scale,
          wireframe,
          showGrid,
          showAxes,
          lightIntensity,
          bgColor,
        },
      });
      const updated = await astrascopeApi.listScenesV5();
      setScenes(updated);
      setSaveMsg('Scene saved to SQLite.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const loadSavedScene = (sc: any) => {
    const c = sc.config || {};
    if (c.pos) setPos(c.pos);
    if (c.rotDeg) setRotDeg(c.rotDeg);
    if (typeof c.scale === 'number') setScale(c.scale);
    if (typeof c.wireframe === 'boolean') setWireframe(c.wireframe);
    if (typeof c.showGrid === 'boolean') setShowGrid(c.showGrid);
    if (typeof c.showAxes === 'boolean') setShowAxes(c.showAxes);
    if (typeof c.lightIntensity === 'number') setLightIntensity(c.lightIntensity);
    if (c.bgColor) setBgColor(c.bgColor);
    if (c.asset_uid) {
      const found = assets.find((a) => a.asset_uid === c.asset_uid);
      if (found) setSelectedAsset(found);
    } else {
      setSelectedAsset(null);
    }
  };

  const toggleFullscreen = () => {
    if (!viewportRef.current) return;
    if (!document.fullscreenElement) {
      viewportRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => undefined);
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => undefined);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Box className="w-5 h-5 text-cyan-400" />
            3D Scientific Model Studio
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect uploaded GLB/GLTF/OBJ/STL assets or built-in reference geometry with real transforms, wireframe, lighting, and scene persistence.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={sceneName}
            onChange={(e) => setSceneName(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
            aria-label="Scene name"
          />
          <button
            type="button"
            onClick={handleSaveScene}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Save className="w-3.5 h-3.5" /> Save Scene
          </button>
          <button
            type="button"
            onClick={resetTransforms}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {saveMsg && <div className="text-xs text-cyan-300 font-mono">{saveMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Scene Hierarchy & Asset Browser */}
        <div className="lg:col-span-3 glass-panel rounded-xl p-4 space-y-4 text-xs">
          <div>
            <div className="font-semibold uppercase tracking-wider text-cyan-300 mb-2">
              Scene Hierarchy &amp; Assets
            </div>
            <button
              type="button"
              onClick={() => setSelectedAsset(null)}
              className={`w-full text-left px-2.5 py-2 rounded-lg border mb-1.5 ${
                !selectedAsset ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100' : 'bg-slate-900/60 border-slate-800 text-slate-300'
              }`}
            >
              Built-in Reference Core (Icosahedron)
            </button>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {assets.map((a) => (
                <button
                  key={a.asset_uid}
                  type="button"
                  onClick={() => setSelectedAsset(a)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border ${
                    selectedAsset?.asset_uid === a.asset_uid
                      ? 'bg-violet-500/15 border-violet-400/60 text-violet-100'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="font-medium truncate">{a.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">.{a.format} · {a.category}</div>
                </button>
              ))}
            </div>
          </div>

          {scenes.length > 0 && (
            <div>
              <div className="font-semibold uppercase tracking-wider text-violet-300 mb-2">
                Saved Scenes ({scenes.length})
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {scenes.map((sc) => (
                  <button
                    key={sc.scene_uid}
                    type="button"
                    onClick={() => loadSavedScene(sc)}
                    className="w-full text-left px-2.5 py-1.5 rounded bg-slate-900/70 hover:bg-slate-800 border border-slate-800 text-slate-300 truncate"
                  >
                    {sc.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3D Viewport */}
        <div
          ref={viewportRef}
          className="lg:col-span-6 relative rounded-xl overflow-hidden border border-cyan-500/20 min-h-[480px] h-[520px]"
          style={{ backgroundColor: bgColor }}
          data-testid="model-studio-viewport"
        >
          <ModuleErrorBoundary moduleName="3D Model Studio Viewport">
            <Canvas camera={{ position: [3.2, 2.5, 4.2], fov: 45 }} dpr={[1, 2]}>
              <color attach="background" args={[bgColor]} />
              <ambientLight intensity={0.45 * lightIntensity} />
              <directionalLight position={[5, 8, 5]} intensity={lightIntensity} />
              <pointLight position={[-5, -3, -5]} intensity={0.5 * lightIntensity} color="#38bdf8" />

              {showGrid && <Grid infiniteGrid fadeDistance={20} cellColor="#1e293b" sectionColor="#334155" />}
              {showAxes && <axesHelper args={[3]} />}

              {visible && (
                <group
                  position={pos}
                  rotation={[
                    THREE.MathUtils.degToRad(rotDeg[0]),
                    THREE.MathUtils.degToRad(rotDeg[1]),
                    THREE.MathUtils.degToRad(rotDeg[2]),
                  ]}
                  scale={scale}
                >
                  {selectedAsset ? (
                    <LoadedAssetMesh
                      fileUrl={selectedAsset.file_url}
                      format={selectedAsset.format}
                      wireframe={wireframe}
                    />
                  ) : (
                    <mesh>
                      <icosahedronGeometry args={[1.1, 1]} />
                      <meshStandardMaterial color="#38bdf8" wireframe={wireframe} roughness={0.35} metalness={0.3} />
                    </mesh>
                  )}
                </group>
              )}

              <OrbitControls makeDefault enablePan enableZoom enableRotate />
            </Canvas>
          </ModuleErrorBoundary>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-slate-950/80 border border-slate-700 text-slate-200"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Inspector Panel */}
        <div className="lg:col-span-3 glass-panel rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold uppercase tracking-wider text-violet-300">
            Inspector &amp; Viewport
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200"
            >
              {visible ? <Eye className="w-3.5 h-3.5 text-cyan-400" /> : <EyeOff className="w-3.5 h-3.5" />}
              {visible ? 'Visible' : 'Hidden'}
            </button>
            <button
              type="button"
              onClick={() => setWireframe((w) => !w)}
              className={`px-2.5 py-1 rounded border ${
                wireframe ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              Wireframe
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              className={`px-2.5 py-1 rounded border ${
                showGrid ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setShowAxes((a) => !a)}
              className={`px-2.5 py-1 rounded border ${
                showAxes ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              Axes
            </button>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Scale</span>
              <span className="font-mono text-cyan-300">{scale.toFixed(2)}x</span>
            </div>
            <input type="range" min={0.2} max={3.0} step={0.1} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Rotation Y</span>
              <span className="font-mono text-cyan-300">{rotDeg[1]}°</span>
            </div>
            <input type="range" min={-180} max={180} step={5} value={rotDeg[1]} onChange={(e) => setRotDeg([rotDeg[0], Number(e.target.value), rotDeg[2]])} className="w-full accent-violet-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Translate X</span>
              <span className="font-mono text-cyan-300">{pos[0].toFixed(1)}</span>
            </div>
            <input type="range" min={-3} max={3} step={0.2} value={pos[0]} onChange={(e) => setPos([Number(e.target.value), pos[1], pos[2]])} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Light Intensity</span>
              <span className="font-mono text-cyan-300">{lightIntensity.toFixed(1)}</span>
            </div>
            <input type="range" min={0.2} max={3.0} step={0.1} value={lightIntensity} onChange={(e) => setLightIntensity(Number(e.target.value))} className="w-full accent-amber-400" />
          </div>

          <div className="flex gap-1.5">
            {[
              { label: 'Deep Space', c: '#040814' },
              { label: 'Slate Lab', c: '#0f172a' },
              { label: 'Neutral', c: '#1e293b' },
            ].map((b) => (
              <button
                key={b.c}
                type="button"
                onClick={() => setBgColor(b.c)}
                className="flex-1 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300"
              >
                {b.label}
              </button>
            ))}
          </div>

          {selectedAsset && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1 text-[11px]">
              <div className="font-semibold text-white">{selectedAsset.name}</div>
              <div>Format: .{selectedAsset.format} · {selectedAsset.file_size_bytes} B</div>
              <div>Vertices: {selectedAsset.validation?.vertex_count ?? '—'} · Tris: {selectedAsset.validation?.triangle_count ?? '—'}</div>
              <div>License: {selectedAsset.license_name}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
