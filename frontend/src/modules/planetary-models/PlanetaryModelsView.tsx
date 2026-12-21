import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Globe2 } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';

interface PlanetSpec {
  id: string;
  name: string;
  color: string;
  diameterKm: string;
  mass: string;
  gravityMs2: string;
  rotationPeriod: string;
  orbitalPeriod: string;
  distanceAU: string;
  atmosphere: string;
  hasRings?: boolean;
  tiltDeg?: number;
}

const PLANET_CATALOG: PlanetSpec[] = [
  { id: 'sun', name: 'Sun', color: '#fbbf24', diameterKm: '1,392,700 km', mass: '1.989 × 10³⁰ kg', gravityMs2: '274.0 m/s²', rotationPeriod: '25.4 days (eq.)', orbitalPeriod: '—', distanceAU: '0.00 AU', atmosphere: 'H (~73%), He (~25%)' },
  { id: 'mercury', name: 'Mercury', color: '#94a3b8', diameterKm: '4,879 km', mass: '3.301 × 10²³ kg', gravityMs2: '3.7 m/s²', rotationPeriod: '58.6 days', orbitalPeriod: '87.97 days', distanceAU: '0.39 AU', atmosphere: 'Trace exosphere (O₂, Na, H₂)' },
  { id: 'venus', name: 'Venus', color: '#f59e0b', diameterKm: '12,104 km', mass: '4.867 × 10²⁴ kg', gravityMs2: '8.87 m/s²', rotationPeriod: '243.0 days (retrograde)', orbitalPeriod: '224.70 days', distanceAU: '0.72 AU', atmosphere: '96.5% CO₂, 3.5% N₂' },
  { id: 'earth', name: 'Earth', color: '#38bdf8', diameterKm: '12,742 km', mass: '5.972 × 10²⁴ kg', gravityMs2: '9.81 m/s²', rotationPeriod: '23h 56m', orbitalPeriod: '365.25 days', distanceAU: '1.00 AU', atmosphere: '78% N₂, 21% O₂, 1% Ar', tiltDeg: 23.4 },
  { id: 'moon', name: 'Moon', color: '#cbd5e1', diameterKm: '3,474 km', mass: '7.342 × 10²² kg', gravityMs2: '1.62 m/s²', rotationPeriod: '27.3 days (tidally locked)', orbitalPeriod: '27.3 days (around Earth)', distanceAU: '1.00 AU', atmosphere: 'Trace surface-bounded exosphere' },
  { id: 'mars', name: 'Mars', color: '#ef4444', diameterKm: '6,779 km', mass: '6.417 × 10²³ kg', gravityMs2: '3.72 m/s²', rotationPeriod: '24h 37m', orbitalPeriod: '686.98 days', distanceAU: '1.52 AU', atmosphere: '95.3% CO₂, 2.6% N₂, 1.9% Ar', tiltDeg: 25.2 },
  { id: 'jupiter', name: 'Jupiter', color: '#fb923c', diameterKm: '139,820 km', mass: '1.898 × 10²⁷ kg', gravityMs2: '24.79 m/s²', rotationPeriod: '9h 56m', orbitalPeriod: '11.86 years', distanceAU: '5.20 AU', atmosphere: '89.8% H₂, 10.2% He' },
  { id: 'saturn', name: 'Saturn', color: '#eab308', diameterKm: '116,460 km', mass: '5.683 × 10²⁶ kg', gravityMs2: '10.44 m/s²', rotationPeriod: '10h 33m', orbitalPeriod: '29.45 years', distanceAU: '9.58 AU', atmosphere: '96.3% H₂, 3.25% He', hasRings: true, tiltDeg: 26.7 },
  { id: 'uranus', name: 'Uranus', color: '#22d3ee', diameterKm: '50,724 km', mass: '8.681 × 10²⁵ kg', gravityMs2: '8.69 m/s²', rotationPeriod: '17h 14m (retrograde)', orbitalPeriod: '84.02 years', distanceAU: '19.20 AU', atmosphere: '82.5% H₂, 15.2% He, 2.3% CH₄', tiltDeg: 97.8 },
  { id: 'neptune', name: 'Neptune', color: '#3b82f6', diameterKm: '49,244 km', mass: '1.024 × 10²⁶ kg', gravityMs2: '11.15 m/s²', rotationPeriod: '16h 06m', orbitalPeriod: '164.8 years', distanceAU: '30.05 AU', atmosphere: '80% H₂, 19% He, 1.5% CH₄', tiltDeg: 28.3 },
];

const PlanetMesh: React.FC<{ planet: PlanetSpec }> = ({ planet }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.25;
  });
  const tilt = THREE.MathUtils.degToRad(planet.tiltDeg || 0);
  return (
    <group ref={ref} rotation={[0, 0, tilt]}>
      <mesh>
        <sphereGeometry args={[1.6, 48, 48]} />
        {planet.id === 'sun' ? (
          <meshBasicMaterial color={planet.color} />
        ) : (
          <meshStandardMaterial color={planet.color} roughness={0.65} metalness={0.12} />
        )}
      </mesh>
      {planet.hasRings && (
        <mesh rotation={[Math.PI / 2.2, 0, 0]}>
          <ringGeometry args={[2.1, 3.2, 64]} />
          <meshStandardMaterial color="#d4b483" side={THREE.DoubleSide} transparent opacity={0.68} />
        </mesh>
      )}
    </group>
  );
};

export const PlanetaryModelsView: React.FC = () => {
  const [selected, setSelected] = useState<PlanetSpec>(PLANET_CATALOG[5]); // Mars default

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Globe2 className="w-5 h-5 text-cyan-400" />
          Planetary Model Explorer
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Interactive 3D models with NASA/JPL planetary physical parameters. Surface materials are procedural/illustrative where spacecraft imagery textures are not loaded.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 glass-panel rounded-xl p-3 space-y-1.5 text-xs">
          {PLANET_CATALOG.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition ${
                selected.id === p.id
                  ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100'
                  : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
              <span className="font-medium">{p.name}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-cyan-500/20 bg-[#03050e] min-h-[420px] h-[460px]" data-testid="planetary-model-viewport">
          <ModuleErrorBoundary moduleName="Planetary Model Viewport">
            <Canvas camera={{ position: [0, 1.5, 5.2], fov: 45 }} dpr={[1, 2]}>
              <color attach="background" args={['#03050e']} />
              <ambientLight intensity={0.35} />
              <directionalLight position={[6, 4, 5]} intensity={1.7} />
              <Stars radius={70} depth={30} count={1500} factor={2.5} fade />
              <PlanetMesh planet={selected} />
              <OrbitControls makeDefault enablePan={false} />
            </Canvas>
          </ModuleErrorBoundary>
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/85 border border-amber-500/35 text-[11px] text-amber-200">
            Illustrative Procedural Surface Material
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-xl p-4 text-xs space-y-2.5">
          <div className="text-base font-bold text-white">{selected.name}</div>
          <div className="space-y-1.5">
            {[
              ['Mean Diameter', selected.diameterKm],
              ['Approximate Mass', selected.mass],
              ['Surface Gravity', selected.gravityMs2],
              ['Rotation Period', selected.rotationPeriod],
              ['Orbital Period', selected.orbitalPeriod],
              ['Distance from Sun', selected.distanceAU],
              ['Atmosphere', selected.atmosphere],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1 border-b border-slate-800/80 gap-2">
                <span className="text-slate-400">{k}</span>
                <span className="font-mono text-slate-200 text-right">{v}</span>
              </div>
            ))}
          </div>
          <div className="p-2.5 rounded bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
            Reference: NASA Planetary Fact Sheet (approximate mean values). Geometry is procedural Three.js sphere/ring meshes.
          </div>
        </div>
      </div>
    </div>
  );
};
