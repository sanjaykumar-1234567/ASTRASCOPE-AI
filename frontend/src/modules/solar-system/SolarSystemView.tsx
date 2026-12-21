import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Focus, Orbit, Pause, Play, RotateCcw, Tag } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';

interface SolarBody {
  id: string;
  name: string;
  category: 'Planet' | 'Dwarf Planet';
  color: string;
  au: number;
  orbitalPeriodDays: number;
  radiusKm: number;
  moonsCount: number;
  speed: number;
  eduDist: number;
  eduRadius: number;
  hasRings?: boolean;
  hasMoon?: boolean;
}

const BODIES: SolarBody[] = [
  { id: 'mercury', name: 'Mercury', category: 'Planet', color: '#94a3b8', au: 0.387, orbitalPeriodDays: 88.0, radiusKm: 2439.7, moonsCount: 0, speed: 1.6, eduDist: 3.5, eduRadius: 0.24 },
  { id: 'venus', name: 'Venus', category: 'Planet', color: '#f59e0b', au: 0.723, orbitalPeriodDays: 224.7, radiusKm: 6051.8, moonsCount: 0, speed: 1.15, eduDist: 5.2, eduRadius: 0.41 },
  { id: 'earth', name: 'Earth', category: 'Planet', color: '#38bdf8', au: 1.0, orbitalPeriodDays: 365.25, radiusKm: 6371.0, moonsCount: 1, speed: 0.9, eduDist: 7.2, eduRadius: 0.45, hasMoon: true },
  { id: 'mars', name: 'Mars', category: 'Planet', color: '#ef4444', au: 1.524, orbitalPeriodDays: 687.0, radiusKm: 3389.5, moonsCount: 2, speed: 0.68, eduDist: 9.2, eduRadius: 0.33 },
  { id: 'ceres', name: 'Ceres', category: 'Dwarf Planet', color: '#a8a29e', au: 2.769, orbitalPeriodDays: 1680.5, radiusKm: 469.7, moonsCount: 0, speed: 0.48, eduDist: 10.8, eduRadius: 0.16 },
  { id: 'jupiter', name: 'Jupiter', category: 'Planet', color: '#fb923c', au: 5.204, orbitalPeriodDays: 4332.6, radiusKm: 69911, moonsCount: 95, speed: 0.35, eduDist: 13.0, eduRadius: 0.95 },
  { id: 'saturn', name: 'Saturn', category: 'Planet', color: '#eab308', au: 9.583, orbitalPeriodDays: 10759.2, radiusKm: 58232, moonsCount: 146, speed: 0.24, eduDist: 16.5, eduRadius: 0.8, hasRings: true },
  { id: 'uranus', name: 'Uranus', category: 'Planet', color: '#22d3ee', au: 19.218, orbitalPeriodDays: 30688.5, radiusKm: 25362, moonsCount: 28, speed: 0.16, eduDist: 19.8, eduRadius: 0.56 },
  { id: 'neptune', name: 'Neptune', category: 'Planet', color: '#3b82f6', au: 30.11, orbitalPeriodDays: 60182, radiusKm: 24622, moonsCount: 16, speed: 0.12, eduDist: 22.8, eduRadius: 0.54 },
  { id: 'pluto', name: 'Pluto', category: 'Dwarf Planet', color: '#cbd5e1', au: 39.48, orbitalPeriodDays: 90560, radiusKm: 1188.3, moonsCount: 5, speed: 0.09, eduDist: 25.4, eduRadius: 0.18 },
];

const CameraRig: React.FC<{ focusTarget: [number, number, number] | null }> = ({ focusTarget }) => {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);

  useFrame(() => {
    if (focusTarget && controlsRef.current) {
      controlsRef.current.target.lerp(new THREE.Vector3(...focusTarget), 0.12);
      controlsRef.current.update();
    } else if (!focusTarget && controlsRef.current) {
      controlsRef.current.target.lerp(new THREE.Vector3(0, 0, 0), 0.08);
      controlsRef.current.update();
    }
  });

  return <OrbitControls ref={controlsRef} makeDefault camera={camera} minDistance={2.5} maxDistance={75} />;
};

const PlanetOrbitNode: React.FC<{
  body: SolarBody;
  scaleMode: 'scientific' | 'educational';
  showOrbits: boolean;
  showLabels: boolean;
  isPlaying: boolean;
  speedMult: number;
  selected: boolean;
  onSelect: (pos: [number, number, number]) => void;
  onPositionUpdate?: (pos: [number, number, number]) => void;
}> = ({
  body,
  scaleMode,
  showOrbits,
  showLabels,
  isPlaying,
  speedMult,
  selected,
  onSelect,
  onPositionUpdate,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const moonRef = useRef<THREE.Mesh>(null);
  const angleRef = useRef((body.au * 1.3) % (Math.PI * 2));
  const moonAngleRef = useRef(0);

  const dist = scaleMode === 'scientific' ? 3.2 + Math.log1p(body.au) * 6.0 : body.eduDist;
  const rad = scaleMode === 'scientific' ? Math.max(0.14, Math.log10(body.radiusKm) * 0.12) : body.eduRadius;

  const orbitPts = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 72; i += 1) {
      const th = (i / 72) * Math.PI * 2;
      pts.push([Math.cos(th) * dist, 0, Math.sin(th) * dist]);
    }
    return pts;
  }, [dist]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (isPlaying) {
      angleRef.current += delta * body.speed * speedMult * 0.5;
      moonAngleRef.current += delta * 2.4 * speedMult;
    }
    const px = Math.cos(angleRef.current) * dist;
    const pz = Math.sin(angleRef.current) * dist;
    groupRef.current.position.set(px, 0, pz);
    if (selected && onPositionUpdate) {
      onPositionUpdate([px, 0, pz]);
    }
    if (moonRef.current) {
      moonRef.current.position.set(
        Math.cos(moonAngleRef.current) * (rad + 0.45),
        0.05,
        Math.sin(moonAngleRef.current) * (rad + 0.45)
      );
    }
  });

  return (
    <>
      {showOrbits && (
        <Line
          points={orbitPts}
          color={selected ? '#22d3ee' : body.category === 'Dwarf Planet' ? '#475569' : '#1e293b'}
          lineWidth={selected ? 1.8 : 1}
        />
      )}
      <group ref={groupRef}>
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            const p = groupRef.current?.position;
            onSelect(p ? [p.x, p.y, p.z] : [dist, 0, 0]);
          }}
        >
          <sphereGeometry args={[rad, 24, 24]} />
          <meshStandardMaterial
            color={body.color}
            emissive={selected ? body.color : '#000000'}
            emissiveIntensity={selected ? 0.35 : 0}
          />
        </mesh>

        {body.hasRings && (
          <mesh rotation={[Math.PI / 2.35, 0.2, 0]}>
            <ringGeometry args={[rad * 1.35, rad * 2.2, 48]} />
            <meshStandardMaterial color="#d4b483" side={THREE.DoubleSide} transparent opacity={0.72} />
          </mesh>
        )}

        {body.hasMoon && (
          <mesh ref={moonRef}>
            <sphereGeometry args={[rad * 0.28, 12, 12]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        )}

        {(showLabels || selected) && (
          <Html distanceFactor={18} position={[0, rad + 0.5, 0]}>
            <div className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-cyan-400/50 text-[10px] text-cyan-100 whitespace-nowrap pointer-events-none">
              {body.name}
            </div>
          </Html>
        )}
      </group>
    </>
  );
};

export const SolarSystemView: React.FC = () => {
  const [scaleMode, setScaleMode] = useState<'scientific' | 'educational'>('educational');
  const [isPlaying, setIsPlaying] = useState(true);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [speedMult, setSpeedMult] = useState(1.0);
  const [selected, setSelected] = useState<SolarBody>(BODIES[2]);
  const [compareBody, setCompareBody] = useState<SolarBody>(BODIES[3]);
  const [followSelected, setFollowSelected] = useState(false);
  const [focusPos, setFocusPos] = useState<[number, number, number] | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Orbit className="w-5 h-5 text-violet-400" />
            Solar System Explorer
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Dedicated heliocentric scene: Sun, 8 planets (Saturn rings, Earth-Moon), and dwarf planets (Ceres, Pluto). JPL J2000.0 physical parameters; simplified Keplerian animation (not a live ephemeris).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setScaleMode('scientific')}
            className={`px-3 py-1.5 rounded-lg border text-xs ${
              scaleMode === 'scientific' ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            Scientific Log-AU Scale
          </button>
          <button
            type="button"
            onClick={() => setScaleMode('educational')}
            className={`px-3 py-1.5 rounded-lg border text-xs ${
              scaleMode === 'educational' ? 'bg-violet-500/20 border-violet-400 text-violet-200' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            Educational (Not to Scale)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 relative rounded-xl overflow-hidden border border-violet-500/20 bg-[#03050e] min-h-[480px] h-[520px]" data-testid="solar-system-viewport">
          <ModuleErrorBoundary moduleName="Solar System Viewport">
            <Canvas camera={{ position: [0, 18, 28], fov: 48 }} dpr={[1, 2]}>
              <color attach="background" args={['#03050e']} />
              <ambientLight intensity={0.32} />
              <pointLight position={[0, 0, 0]} intensity={2.9} distance={90} decay={0.5} color="#fde68a" />
              <Stars radius={95} depth={30} count={2400} factor={3} fade />
              <mesh>
                <sphereGeometry args={[1.9, 32, 32]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
              {BODIES.map((b) => (
                <PlanetOrbitNode
                  key={b.id}
                  body={b}
                  scaleMode={scaleMode}
                  showOrbits={showOrbits}
                  showLabels={showLabels}
                  isPlaying={isPlaying}
                  speedMult={speedMult}
                  selected={selected.id === b.id}
                  onSelect={(pos) => {
                    setSelected(b);
                    if (followSelected) setFocusPos(pos);
                  }}
                  onPositionUpdate={(pos) => {
                    if (followSelected && selected.id === b.id) setFocusPos(pos);
                  }}
                />
              ))}
              <CameraRig focusTarget={followSelected ? focusPos : null} />
            </Canvas>
          </ModuleErrorBoundary>

          <div className="absolute top-3 left-3 flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-950/85 border border-amber-500/40 text-[11px] text-amber-200">
              {scaleMode === 'scientific'
                ? 'SCIENTIFIC LOG-AU SCALE · SIMPLIFIED KEPLERIAN MOTION'
                : 'EDUCATIONAL SCALE (NOT TO SCALE · ILLUSTRATIVE)'}
            </span>
          </div>

          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 bg-slate-950/85 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
            <button type="button" onClick={() => setIsPlaying((p) => !p)} className="inline-flex items-center gap-1 text-cyan-300">
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" onClick={() => setShowOrbits((o) => !o)} className="px-2 py-0.5 rounded bg-slate-800 text-slate-200">
              {showOrbits ? 'Hide Orbits' : 'Show Orbits'}
            </button>
            <button type="button" onClick={() => setShowLabels((l) => !l)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-200">
              <Tag className="w-3 h-3" /> {showLabels ? 'Hide Labels' : 'Show Labels'}
            </button>
            <button
              type="button"
              onClick={() => setFollowSelected((f) => !f)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${
                followSelected ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50' : 'bg-slate-800 text-slate-200'
              }`}
            >
              <Focus className="w-3 h-3" /> {followSelected ? 'Unlock Camera' : 'Focus Selected'}
            </button>
            <button type="button" onClick={() => setSpeedMult(1.0)} className="inline-flex items-center gap-1 text-slate-300">
              <RotateCcw className="w-3 h-3" /> 1x
            </button>
            <input type="range" min={0.2} max={4.0} step={0.2} value={speedMult} onChange={(e) => setSpeedMult(Number(e.target.value))} className="w-20 accent-cyan-400" aria-label="Time speed" />
          </div>
        </div>

        <div className="lg:col-span-3 glass-panel rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold uppercase tracking-wider text-cyan-300">Solar System Bodies (J2000.0)</div>
          <div className="grid grid-cols-2 gap-1.5">
            {BODIES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelected(b)}
                className={`px-2.5 py-1.5 rounded border text-left ${
                  selected.id === b.id ? 'bg-cyan-500/15 border-cyan-400 text-cyan-100' : 'bg-slate-900/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-medium">{b.name}</div>
                <div className="text-[9px] text-slate-400">{b.category}</div>
              </button>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="font-semibold text-white">{selected.name} ({selected.category})</div>
            <div>Semi-Major Axis: <span className="font-mono text-cyan-300">{selected.au} AU</span></div>
            <div>Orbital Period: <span className="font-mono text-slate-200">{selected.orbitalPeriodDays.toLocaleString()} d</span></div>
            <div>Mean Radius: <span className="font-mono text-slate-200">{selected.radiusKm.toLocaleString()} km</span></div>
            <div>Known Moons: <span className="font-mono text-violet-300">{selected.moonsCount}</span></div>
          </div>

          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-violet-300">Compare vs</span>
              <select
                value={compareBody.id}
                onChange={(e) => {
                  const found = BODIES.find((b) => b.id === e.target.value);
                  if (found) setCompareBody(found);
                }}
                className="bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-200"
              >
                {BODIES.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="text-[11px] text-slate-300">
              Radius Ratio: <span className="font-mono text-cyan-300">{(selected.radiusKm / compareBody.radiusKm).toFixed(2)}x</span>
            </div>
            <div className="text-[11px] text-slate-300">
              Distance Ratio: <span className="font-mono text-cyan-300">{(selected.au / compareBody.au).toFixed(2)}x</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
