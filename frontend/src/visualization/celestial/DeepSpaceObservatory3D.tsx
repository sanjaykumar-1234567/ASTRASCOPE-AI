import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Sparkles } from 'lucide-react';

export type DeepSpaceEnvironment =
  | 'spiral-galaxy'
  | 'elliptical-galaxy'
  | 'nebula'
  | 'star-cluster'
  | 'deep-survey';

interface DeepSpaceObject {
  id: string;
  name: string;
  category: string;
  position: [number, number, number];
  distanceLabel: string;
  notes: string;
  provenance: 'PROCEDURAL' | 'REAL OBSERVATION';
}

interface DeepSpaceObservatory3DProps {
  sdssObjects?: Array<Record<string, any>>;
  mastStatus?: Record<string, any> | null;
  compact?: boolean;
}

const ENV_META: Record<
  DeepSpaceEnvironment,
  { label: string; scale: string; description: string; objects: DeepSpaceObject[] }
> = {
  'spiral-galaxy': {
    label: 'Spiral Galaxy',
    scale: 'Diameter ~30 kpc (Illustrative)',
    description: 'Logarithmic spiral arms, galactic bulge, and disk population.',
    objects: [
      { id: 'sg-core', name: 'Galactic Bulge / Core', category: 'Central Region', position: [0, 0, 0], distanceLabel: '0 kpc (Origin)', notes: 'Old Population II stars and central bar potential.', provenance: 'PROCEDURAL' },
      { id: 'sg-arm-a', name: 'Perseus-like Arm Knot', category: 'H II Star-Forming Knot', position: [4.2, 0.15, 2.8], distanceLabel: '~8.5 kpc from core', notes: 'Young OB associations tracing spiral density wave.', provenance: 'PROCEDURAL' },
      { id: 'sg-arm-b', name: 'Outer Disk Halo Clump', category: 'Outer Disk', position: [-5.1, -0.2, -3.4], distanceLabel: '~13.2 kpc from core', notes: 'Lower metallicity outer spiral arm stars.', provenance: 'PROCEDURAL' },
    ],
  },
  'elliptical-galaxy': {
    label: 'Elliptical Galaxy',
    scale: 'Effective Radius ~12 kpc (Illustrative)',
    description: 'Triaxial spheroidal stellar distribution with negligible cold gas disk.',
    objects: [
      { id: 'eg-core', name: 'Spheroidal Core', category: 'Elliptical Nucleus', position: [0, 0, 0], distanceLabel: '0 kpc', notes: 'High stellar velocity dispersion; pressure-supported.', provenance: 'PROCEDURAL' },
      { id: 'eg-halo', name: 'Outer Stellar Envelope', category: 'Halo', position: [3.8, 1.9, -2.1], distanceLabel: '~10 kpc', notes: 'Diffuse old red-giant-dominated halo.', provenance: 'PROCEDURAL' },
    ],
  },
  nebula: {
    label: 'Nebula & Star-Forming Region',
    scale: 'Span ~15 pc (Illustrative)',
    description: 'Ionized emission filaments and embedded protostellar cluster.',
    objects: [
      { id: 'neb-trapezium', name: 'Central OB Protostars', category: 'Ionizing Cluster', position: [0, 0.2, 0], distanceLabel: '~0.5 pc core', notes: 'UV radiation photoionizing surrounding H II gas.', provenance: 'PROCEDURAL' },
      { id: 'neb-pillar', name: 'Dense Molecular Pillar', category: 'Dust & Gas', position: [-2.6, -0.6, 2.1], distanceLabel: '~4.2 pc', notes: 'Cold molecular cloud sculpted by stellar winds.', provenance: 'PROCEDURAL' },
    ],
  },
  'star-cluster': {
    label: 'Star Cluster',
    scale: 'Tidal Radius ~40 pc (Illustrative)',
    description: 'Gravitationally bound globular cluster with dense King-profile core.',
    objects: [
      { id: 'sc-core', name: 'Cluster Core', category: 'Dense Stellar Core', position: [0, 0, 0], distanceLabel: '< 2 pc', notes: 'High stellar density; blue stragglers and binaries.', provenance: 'PROCEDURAL' },
      { id: 'sc-halo', name: 'Tidal Halo Star', category: 'Cluster Halo', position: [3.5, 2.2, 1.8], distanceLabel: '~24 pc', notes: 'Stars near the cluster tidal boundary.', provenance: 'PROCEDURAL' },
    ],
  },
  'deep-survey': {
    label: 'Deep-Space Survey',
    scale: 'Comoving Cone (Illustrative / Catalog Overlay)',
    description: 'Multi-redshift extragalactic survey cone with SDSS DR18 / MAST catalog markers when queried.',
    objects: [
      { id: 'ds-lowz', name: 'Low-z Survey Shell', category: 'z < 0.2', position: [1.5, 0.5, 2.2], distanceLabel: 'z ~ 0.1', notes: 'Nearby resolved galaxies in survey footprint.', provenance: 'PROCEDURAL' },
      { id: 'ds-highz', name: 'Deep Field Shell', category: 'z > 1.0', position: [-3.2, 1.4, -4.5], distanceLabel: 'z > 1.0', notes: 'High-redshift galaxies in deep-field cone.', provenance: 'PROCEDURAL' },
    ],
  },
};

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

const DeepSpaceParticles: React.FC<{
  env: DeepSpaceEnvironment;
  arms: number;
  count: number;
  rotateSpeed: number;
}> = ({ env, arms, count, rotateSpeed }) => {
  const groupRef = useRef<THREE.Group>(null);

  const { positions, colors } = useMemo(() => {
    const rng = mulberry32(1337 + env.length * 97 + arms * 13);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cCore = new THREE.Color('#fde68a');
    const cArm = new THREE.Color('#38bdf8');
    const cNeb = new THREE.Color('#a855f7');
    const cRed = new THREE.Color('#fb7185');

    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      let z = 0;
      let mixCol = cArm;

      if (env === 'spiral-galaxy') {
        const r = Math.pow(rng(), 0.72) * 9.5;
        const armAngle = ((i % arms) / arms) * Math.PI * 2;
        const spin = r * 0.95;
        const scatter = (rng() - 0.5) * (0.45 + r * 0.14);
        x = Math.cos(armAngle + spin) * r + scatter;
        z = Math.sin(armAngle + spin) * r + scatter;
        y = (rng() - 0.5) * (1.3 / (1 + r * 0.45));
        mixCol = r < 2.1 ? cCore : rng() > 0.75 ? cNeb : cArm;
      } else if (env === 'elliptical-galaxy') {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const r = Math.pow(rng(), 1.6) * 7.5;
        const s = Math.sqrt(1 - u * u);
        x = r * s * Math.cos(theta) * 1.35;
        y = r * u * 0.85;
        z = r * s * Math.sin(theta) * 1.05;
        mixCol = r < 2.2 ? cCore : cRed;
      } else if (env === 'nebula') {
        const lobe = i % 3;
        const cx = (lobe - 1) * 2.4;
        const cz = (lobe === 1 ? 1.5 : -1.2);
        const r = Math.pow(rng(), 0.65) * 4.8;
        const th = rng() * Math.PI * 2;
        const ph = Math.acos(2 * rng() - 1);
        x = cx + r * Math.sin(ph) * Math.cos(th);
        y = (rng() - 0.5) * 3.4;
        z = cz + r * Math.sin(ph) * Math.sin(th);
        mixCol = rng() > 0.45 ? cNeb : rng() > 0.5 ? cRed : cArm;
      } else if (env === 'star-cluster') {
        const r = Math.pow(rng(), 2.1) * 6.5;
        const th = rng() * Math.PI * 2;
        const ph = Math.acos(2 * rng() - 1);
        x = r * Math.sin(ph) * Math.cos(th);
        y = r * Math.cos(ph);
        z = r * Math.sin(ph) * Math.sin(th);
        mixCol = r < 1.5 ? cCore : cArm;
      } else {
        // deep-survey cone
        const zDepth = (rng() - 0.5) * 14.0;
        const spread = 1.5 + Math.abs(zDepth + 7) * 0.42;
        x = (rng() - 0.5) * spread * 2;
        y = (rng() - 0.5) * spread * 1.4;
        z = zDepth;
        mixCol = zDepth < 0 ? cRed : cArm;
      }

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      col[i * 3] = mixCol.r;
      col[i * 3 + 1] = mixCol.g;
      col[i * 3 + 2] = mixCol.b;
    }
    return { positions: pos, colors: col };
  }, [env, arms, count]);

  useFrame((_, delta) => {
    if (groupRef.current && rotateSpeed > 0) {
      groupRef.current.rotation.y += delta * rotateSpeed;
    }
  });

  return (
    <group ref={groupRef}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.085} vertexColors transparent opacity={0.9} sizeAttenuation />
      </points>
    </group>
  );
};

export const DeepSpaceObservatory3D: React.FC<DeepSpaceObservatory3DProps> = ({
  sdssObjects = [],
  compact = false,
}) => {
  const [env, setEnv] = useState<DeepSpaceEnvironment>('spiral-galaxy');
  const [arms, setArms] = useState(4);
  const [count, setCount] = useState(4500);
  const [rotateSpeed, setRotateSpeed] = useState(0.06);

  const meta = ENV_META[env];
  const catalogObjects: DeepSpaceObject[] = useMemo(() => {
    if (env !== 'deep-survey' || sdssObjects.length === 0) return meta.objects;
    const mapped: DeepSpaceObject[] = sdssObjects.slice(0, 5).map((obj, idx) => ({
      id: `sdss-${obj.objid || idx}`,
      name: `SDSS ${obj.objid || `Obj-${idx + 1}`}`,
      category: `SDSS DR18 (${obj.spec_class || 'GALAXY'})`,
      position: [
        ((Number(obj.ra || 180) % 60) - 30) * 0.16,
        ((Number(obj.dec || 0) % 40) - 20) * 0.14,
        -3.5 + idx * 1.6,
      ],
      distanceLabel: obj.z !== undefined ? `z = ${Number(obj.z).toFixed(4)}` : 'Catalog RA/Dec',
      notes: `RA ${obj.ra ?? '—'}°, Dec ${obj.dec ?? '—'}°`,
      provenance: 'REAL OBSERVATION',
    }));
    return [...mapped, ...meta.objects];
  }, [env, sdssObjects, meta.objects]);

  const [selectedObj, setSelectedObj] = useState<DeepSpaceObject>(meta.objects[0]);

  return (
    <div className="space-y-3" data-testid="deep-space-observatory">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ENV_META) as DeepSpaceEnvironment[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setEnv(key);
                setSelectedObj(ENV_META[key].objects[0]);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs transition ${
                env === key
                  ? 'bg-violet-500/20 border-violet-400 text-violet-100'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {ENV_META[key].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-300">
          <label className="flex items-center gap-1.5">
            <span>Particles</span>
            <input
              type="range"
              min={1500}
              max={8000}
              step={500}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-20 accent-violet-400"
            />
          </label>
          {env === 'spiral-galaxy' && (
            <label className="flex items-center gap-1.5">
              <span>Arms ({arms})</span>
              <input
                type="range"
                min={2}
                max={6}
                step={1}
                value={arms}
                onChange={(e) => setArms(Number(e.target.value))}
                className="w-16 accent-cyan-400"
              />
            </label>
          )}
          <label className="flex items-center gap-1.5">
            <span>Spin</span>
            <input
              type="range"
              min={0}
              max={0.25}
              step={0.01}
              value={rotateSpeed}
              onChange={(e) => setRotateSpeed(Number(e.target.value))}
              className="w-16 accent-cyan-400"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          className={`lg:col-span-9 relative rounded-xl overflow-hidden border border-violet-500/25 bg-[#02040b] ${
            compact ? 'h-[360px] min-h-[340px]' : 'min-h-[460px] h-[500px]'
          }`}
          data-testid="r3f-deepspace-container"
        >
          <Canvas camera={{ position: [0, 8, 16], fov: 50 }} dpr={[1, 2]}>
            <color attach="background" args={['#02040b']} />
            <ambientLight intensity={0.4} />
            <DeepSpaceParticles env={env} arms={arms} count={count} rotateSpeed={rotateSpeed} />
            {catalogObjects.map((obj) => {
              const isSel = selectedObj.id === obj.id;
              return (
                <group key={obj.id} position={obj.position}>
                  <mesh onClick={(e) => { e.stopPropagation(); setSelectedObj(obj); }}>
                    <sphereGeometry args={[isSel ? 0.28 : 0.18, 16, 16]} />
                    <meshBasicMaterial color={obj.provenance === 'REAL OBSERVATION' ? '#34d399' : '#22d3ee'} />
                  </mesh>
                  {isSel && (
                    <Html distanceFactor={14} position={[0, 0.45, 0]}>
                      <div className="px-2 py-0.5 rounded bg-slate-950/90 border border-violet-400/70 text-[10px] text-violet-100 whitespace-nowrap pointer-events-none">
                        {obj.name}
                      </div>
                    </Html>
                  )}
                </group>
              );
            })}
            <OrbitControls enablePan enableZoom enableRotate minDistance={3} maxDistance={40} />
          </Canvas>

          <div className="absolute top-3 left-3 flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-950/85 border border-violet-500/40 text-[11px] text-violet-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Deep-Space Observatory (Three.js)
            </span>
            <span className="px-2.5 py-1 rounded bg-amber-950/75 border border-amber-500/40 text-[11px] text-amber-200">
              {env === 'deep-survey' && sdssObjects.length > 0
                ? 'PROCEDURAL CONE + REAL SDSS DR18 CATALOG MARKERS'
                : 'PROCEDURAL / ILLUSTRATIVE STRUCTURE (NOT TELESCOPE IMAGE)'}
            </span>
          </div>

          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-slate-950/85 border border-slate-800 text-[11px] font-mono text-cyan-300">
            Scale: {meta.scale}
          </div>
        </div>

        <div
          className={`lg:col-span-3 glass-panel rounded-xl p-4 space-y-3 text-xs ${
            compact ? 'lg:h-[360px] lg:overflow-y-auto' : ''
          }`}
        >
          <div>
            <div className="font-semibold text-white">{meta.label}</div>
            <p className="text-[11px] text-slate-400 mt-1">{meta.description}</p>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
              Selectable Objects
            </div>
            {catalogObjects.map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => setSelectedObj(obj)}
                className={`w-full text-left px-2.5 py-1.5 rounded border ${
                  selectedObj.id === obj.id
                    ? 'bg-violet-500/15 border-violet-400 text-violet-100'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-medium truncate">{obj.name}</div>
                <div className="text-[10px] text-slate-400">{obj.category}</div>
              </button>
            ))}
          </div>

          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white">{selectedObj.name}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                  selectedObj.provenance === 'REAL OBSERVATION'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {selectedObj.provenance}
              </span>
            </div>
            <div className="text-cyan-300 font-mono text-[11px]">{selectedObj.distanceLabel}</div>
            <p className="text-[11px] text-slate-400">{selectedObj.notes}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
