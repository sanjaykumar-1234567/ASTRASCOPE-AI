import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Info, Pause, Play, Sparkles } from 'lucide-react';
import { CELESTIAL_BODIES, type CelestialBodySpec } from '../data/sampleData';

interface OrbitingBodyProps {
  body: CelestialBodySpec;
  isSelected: boolean;
  isPlaying: boolean;
  onSelect: (body: CelestialBodySpec) => void;
}

const OrbitingBody: React.FC<OrbitingBodyProps> = ({
  body,
  isSelected,
  isPlaying,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const angleRef = useRef<number>((body.orbitRadiusScene * 0.7) % (Math.PI * 2));

  const orbitPoints = useMemo(() => {
    if (body.orbitRadiusScene <= 0) return [];
    const pts: [number, number, number][] = [];
    const segments = 96;
    const incRad = THREE.MathUtils.degToRad(body.inclinationDeg);
    for (let i = 0; i <= segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const x = Math.cos(theta) * body.orbitRadiusScene;
      const z = Math.sin(theta) * body.orbitRadiusScene * Math.cos(incRad);
      const y = Math.sin(theta) * body.orbitRadiusScene * Math.sin(incRad);
      pts.push([x, y, z]);
    }
    return pts;
  }, [body.orbitRadiusScene, body.inclinationDeg]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (body.orbitRadiusScene === 0) {
      if (isPlaying) groupRef.current.rotation.y += delta * 0.15;
      return;
    }
    if (isPlaying) {
      angleRef.current += delta * body.orbitalSpeedScene * 0.55;
    }
    const incRad = THREE.MathUtils.degToRad(body.inclinationDeg);
    const x = Math.cos(angleRef.current) * body.orbitRadiusScene;
    const z = Math.sin(angleRef.current) * body.orbitRadiusScene * Math.cos(incRad);
    const y = Math.sin(angleRef.current) * body.orbitRadiusScene * Math.sin(incRad);
    groupRef.current.position.set(x, y, z);
    groupRef.current.rotation.y += delta * 0.4;
  });

  const isSun = body.id === 'sun';

  return (
    <>
      {orbitPoints.length > 0 && (
        <Line
          points={orbitPoints}
          color={isSelected ? '#22d3ee' : '#1e3a5f'}
          lineWidth={isSelected ? 1.8 : 1}
          transparent
          opacity={isSelected ? 0.85 : 0.45}
        />
      )}
      <group ref={groupRef}>
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            onSelect(body);
          }}
        >
          <sphereGeometry args={[body.radiusScene, 32, 32]} />
          {isSun ? (
            <meshBasicMaterial color={body.color} />
          ) : (
            <meshStandardMaterial
              color={body.color}
              roughness={0.55}
              metalness={0.15}
              emissive={isSelected ? body.color : '#000000'}
              emissiveIntensity={isSelected ? 0.28 : 0}
            />
          )}
        </mesh>

        {body.hasRings && (
          <mesh rotation={[Math.PI / 2.4, 0.2, 0]}>
            <ringGeometry args={[body.radiusScene * 1.35, body.radiusScene * 2.15, 64]} />
            <meshStandardMaterial
              color="#d4b483"
              side={THREE.DoubleSide}
              transparent
              opacity={0.65}
            />
          </mesh>
        )}

        {isSelected && (
          <Html distanceFactor={16} position={[0, body.radiusScene + 0.65, 0]}>
            <div className="px-2 py-0.5 rounded bg-slate-950/90 border border-cyan-400/60 text-[10px] font-medium text-cyan-200 whitespace-nowrap pointer-events-none">
              {body.name}
            </div>
          </Html>
        )}
      </group>
    </>
  );
};

export const CelestialExplorer3D: React.FC = () => {
  const [selectedBody, setSelectedBody] = useState<CelestialBodySpec>(CELESTIAL_BODIES[3]);
  const [isPlaying, setIsPlaying] = useState(true);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      <div
        className="lg:col-span-9 relative rounded-xl overflow-hidden border border-violet-500/20 bg-[#03050e] min-h-[480px] h-[540px]"
        data-testid="r3f-celestial-container"
      >
        <Canvas camera={{ position: [0, 15, 26], fov: 48 }} dpr={[1, 2]}>
          <color attach="background" args={['#03050e']} />
          <ambientLight intensity={0.28} />
          <pointLight position={[0, 0, 0]} intensity={2.8} distance={80} decay={0.6} color="#fde68a" />
          <Stars radius={90} depth={45} count={2800} factor={3.2} saturation={0.2} fade speed={0.4} />

          {CELESTIAL_BODIES.map((body) => (
            <OrbitingBody
              key={body.id}
              body={body}
              isSelected={selectedBody.id === body.id}
              isPlaying={isPlaying}
              onSelect={setSelectedBody}
            />
          ))}

          <OrbitControls enablePan enableZoom enableRotate minDistance={5} maxDistance={65} />
        </Canvas>

        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-md bg-slate-950/85 border border-violet-500/35 text-[11px] font-medium text-violet-300 backdrop-blur">
            Three.js / React Three Fiber
          </span>
          <span className="px-2.5 py-1 rounded-md bg-amber-950/75 border border-amber-500/35 text-[11px] text-amber-200 backdrop-blur">
            Illustrative Scale (Non-Ephemeris)
          </span>
        </div>

        <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 transition"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 text-cyan-400" /> : <Play className="w-3.5 h-3.5 text-cyan-400" />}
            {isPlaying ? 'Pause Orbits' : 'Resume Orbits'}
          </button>
        </div>
      </div>

      <div className="lg:col-span-3 flex flex-col gap-3">
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
            <Sparkles className="w-4 h-4" />
            Celestial Bodies
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
            {CELESTIAL_BODIES.map((body) => (
              <button
                key={body.id}
                type="button"
                onClick={() => setSelectedBody(body)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs transition ${
                  selectedBody.id === body.id
                    ? 'bg-violet-500/15 border-violet-400/60 text-violet-100'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: body.color }}
                />
                <div className="truncate">
                  <div className="font-medium truncate">{body.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{body.classification}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
            <Info className="w-4 h-4" />
            Object Metadata
          </div>
          <div className="text-sm font-semibold text-slate-100">{selectedBody.name}</div>
          <div className="text-[11px] text-slate-400 mb-3">{selectedBody.classification}</div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Mean Radius</span>
              <span className="font-mono text-slate-200">{selectedBody.referenceMetadata.meanRadiusKm}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Semi-Major Axis</span>
              <span className="font-mono text-slate-200">{selectedBody.referenceMetadata.semiMajorAxisAU}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Orbital Period</span>
              <span className="font-mono text-slate-200">{selectedBody.referenceMetadata.orbitalPeriodDays}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Temperature</span>
              <span className="font-mono text-slate-200">{selectedBody.referenceMetadata.surfaceTempK}</span>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-amber-200/80 bg-amber-950/40 border border-amber-500/25 rounded-lg p-2">
            {selectedBody.illustrativeNote}
          </p>
        </div>
      </div>
    </div>
  );
};
