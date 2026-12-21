import React, { useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Download, RotateCcw, Save, Sparkles } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

type GeneratorType =
  | 'planet'
  | 'moon'
  | 'star'
  | 'galaxy'
  | 'nebula'
  | 'satellite_body'
  | 'solar_panel'
  | 'atmospheric_shell'
  | 'terrain';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ProceduralGeneratorView: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const [genType, setGenType] = useState<GeneratorType>('planet');
  const [seed, setSeed] = useState(42);
  const [radius, setRadius] = useState(1.2);
  const [detail, setDetail] = useState(24);
  const [noiseAmp, setNoiseAmp] = useState(0.12);
  const [arms, setArms] = useState(4);
  const [particleCount, setParticleCount] = useState(1800);
  const [color, setColor] = useState('#38bdf8');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const generatedObject = useMemo(() => {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    group.name = `procedural_${genType}_seed_${seed}`;

    if (genType === 'planet' || genType === 'moon' || genType === 'star') {
      const geom = new THREE.SphereGeometry(radius, detail, detail);
      const pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const disp = 1.0 + (rng() - 0.5) * noiseAmp * (genType === 'star' ? 0.2 : 1.0);
        pos.setXYZ(i, vx * disp, vy * disp, vz * disp);
      }
      geom.computeVertexNormals();
      const mat =
        genType === 'star'
          ? new THREE.MeshBasicMaterial({ color })
          : new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.1 });
      group.add(new THREE.Mesh(geom, mat));
    } else if (genType === 'galaxy' || genType === 'nebula') {
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i += 1) {
        const r = Math.pow(rng(), 0.7) * radius * 2.4;
        const armAngle = genType === 'galaxy' ? ((i % arms) / arms) * Math.PI * 2 : rng() * Math.PI * 2;
        const spin = genType === 'galaxy' ? r * 1.4 : 0;
        const scatter = (rng() - 0.5) * (0.35 + noiseAmp * 2.0);
        positions[i * 3] = Math.cos(armAngle + spin) * r + scatter;
        positions[i * 3 + 1] = (rng() - 0.5) * (genType === 'nebula' ? radius * 1.2 : 0.35);
        positions[i * 3 + 2] = Math.sin(armAngle + spin) * r + scatter;
      }
      const pGeom = new THREE.BufferGeometry();
      pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({ color, size: 0.045, transparent: true, opacity: 0.88 });
      group.add(new THREE.Points(pGeom, pMat));
    } else if (genType === 'satellite_body' || genType === 'solar_panel') {
      const bodyGeom =
        genType === 'solar_panel'
          ? new THREE.BoxGeometry(radius * 2.2, 0.06, radius * 0.8)
          : new THREE.BoxGeometry(radius, radius * 1.2, radius);
      const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.35 });
      group.add(new THREE.Mesh(bodyGeom, bodyMat));
    } else if (genType === 'atmospheric_shell') {
      const sGeom = new THREE.SphereGeometry(radius * 1.25, detail, detail);
      const sMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, wireframe: true });
      group.add(new THREE.Mesh(sGeom, sMat));
    } else {
      // terrain
      const tGeom = new THREE.PlaneGeometry(radius * 3, radius * 3, detail, detail);
      tGeom.rotateX(-Math.PI / 2);
      const pos = tGeom.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = Math.sin(x * 1.8 + seed) * Math.cos(z * 1.8) * noiseAmp * 3.0 + (rng() - 0.5) * noiseAmp;
        pos.setY(i, y);
      }
      tGeom.computeVertexNormals();
      const tMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(tGeom, tMat));
    }
    return group;
  }, [genType, seed, radius, detail, noiseAmp, arms, particleCount, color]);

  const resetDefaults = () => {
    setSeed(42);
    setRadius(1.2);
    setDetail(24);
    setNoiseAmp(0.12);
    setArms(4);
    setParticleCount(1800);
    setColor('#38bdf8');
  };

  const handleSaveConfig = async () => {
    setStatusMsg('Saving procedural config...');
    try {
      const res = await astrascopeApi.saveProceduralConfigV5({
        name: `${genType} (seed ${seed})`,
        generator_type: genType,
        seed,
        parameters: { radius, detail, noiseAmp, arms, particleCount, color },
      });
      setStatusMsg(`Saved config ${res.config_uid}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleExportGLB = () => {
    const exporter = new GLTFExporter();
    exporter.parse(
      generatedObject,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
        const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `astrascope_${genType}_seed${seed}.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMsg(`Exported astrascope_${genType}_seed${seed}.${ext}`);
      },
      (err) => setStatusMsg(`Export error: ${String(err)}`),
      { binary: true }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-400" />
            Procedural 3D Model Generator
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Seed-reproducible Three.js geometry generator with live preview, SQLite config persistence, and binary GLB export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
          >
            <Save className="w-3.5 h-3.5" /> Save Config
          </button>
          <button
            type="button"
            onClick={handleExportGLB}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Download className="w-3.5 h-3.5" /> Export GLB
          </button>
        </div>
      </div>

      {statusMsg && <div className="text-xs font-mono text-cyan-300">{statusMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 glass-panel rounded-xl p-4 space-y-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Generator Type</label>
            <select
              value={genType}
              onChange={(e) => setGenType(e.target.value as GeneratorType)}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100"
            >
              <option value="planet">Planet</option>
              <option value="moon">Moon</option>
              <option value="star">Star</option>
              <option value="galaxy">Spiral Galaxy</option>
              <option value="nebula">Nebula Structure</option>
              <option value="satellite_body">Satellite Bus</option>
              <option value="solar_panel">Solar Panel Wing</option>
              <option value="atmospheric_shell">Atmospheric Shell</option>
              <option value="terrain">Terrain Surface</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-400 mb-1">Seed</label>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Color</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full h-8 rounded bg-slate-900 border border-slate-800"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1"><span>Radius / Scale</span><span className="font-mono text-cyan-300">{radius.toFixed(1)}</span></div>
            <input type="range" min={0.4} max={2.4} step={0.1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1"><span>Mesh Detail</span><span className="font-mono text-cyan-300">{detail}</span></div>
            <input type="range" min={8} max={48} step={4} value={detail} onChange={(e) => setDetail(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1"><span>Noise / Relief</span><span className="font-mono text-cyan-300">{noiseAmp.toFixed(2)}</span></div>
            <input type="range" min={0} max={0.5} step={0.02} value={noiseAmp} onChange={(e) => setNoiseAmp(Number(e.target.value))} className="w-full accent-violet-400" />
          </div>

          {(genType === 'galaxy' || genType === 'nebula') && (
            <>
              <div>
                <div className="flex justify-between mb-1"><span>Particles</span><span className="font-mono text-cyan-300">{particleCount}</span></div>
                <input type="range" min={300} max={4000} step={100} value={particleCount} onChange={(e) => setParticleCount(Number(e.target.value))} className="w-full accent-cyan-400" />
              </div>
              {genType === 'galaxy' && (
                <div>
                  <div className="flex justify-between mb-1"><span>Spiral Arms</span><span className="font-mono text-cyan-300">{arms}</span></div>
                  <input type="range" min={2} max={8} step={1} value={arms} onChange={(e) => setArms(Number(e.target.value))} className="w-full accent-violet-400" />
                </div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-violet-500/20 bg-[#03050e] min-h-[460px] h-[500px]" data-testid="procedural-viewport">
          <ModuleErrorBoundary moduleName="Procedural Generator Viewport">
            <Canvas camera={{ position: [0, 2.2, 5.0], fov: 45 }} dpr={[1, 2]}>
              <color attach="background" args={['#03050e']} />
              <ambientLight intensity={0.45} />
              <directionalLight position={[5, 6, 4]} intensity={1.5} />
              <group ref={groupRef}>
                <primitive object={generatedObject} />
              </group>
              <OrbitControls makeDefault />
            </Canvas>
          </ModuleErrorBoundary>
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/85 border border-amber-500/40 text-[11px] text-amber-200">
            Procedural Geometry (Illustrative · Seed {seed})
          </div>
        </div>
      </div>
    </div>
  );
};
