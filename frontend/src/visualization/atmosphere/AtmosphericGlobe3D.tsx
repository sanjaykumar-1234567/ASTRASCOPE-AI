import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Eye, EyeOff, Wind } from 'lucide-react';
import { ATMOSPHERIC_LAYERS } from '../data/sampleData';

interface WindParticlesProps {
  windSpeed: number;
  windDirectionDeg: number;
  particleCount?: number;
}

const WindParticles: React.FC<WindParticlesProps> = ({
  windSpeed,
  windDirectionDeg,
  particleCount = 900,
}) => {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, sphericalCoords } = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const coords: { r: number; theta: number; phi: number; speedFactor: number }[] = [];

    for (let i = 0; i < particleCount; i += 1) {
      const r = 2.14 + (i % 4) * 0.14 + ((i * 17) % 10) * 0.008;
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      coords.push({
        r,
        theta,
        phi,
        speedFactor: 0.7 + ((i * 13) % 7) * 0.1,
      });

      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return { positions: pos, sphericalCoords: coords };
  }, [particleCount]);

  useFrame((_, delta) => {
    const points = pointsRef.current;
    if (!points) return;

    const attr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const dirRad = THREE.MathUtils.degToRad(windDirectionDeg);
    const zonalSign = Math.cos(dirRad);
    const meridionalShift = Math.sin(dirRad) * 0.25;

    for (let i = 0; i < sphericalCoords.length; i += 1) {
      const c = sphericalCoords[i];
      c.theta += delta * 0.45 * windSpeed * c.speedFactor * zonalSign;
      c.phi += delta * 0.18 * windSpeed * meridionalShift;
      if (c.phi < 0.15) c.phi = Math.PI - 0.15;
      if (c.phi > Math.PI - 0.15) c.phi = 0.15;

      arr[i * 3] = c.r * Math.sin(c.phi) * Math.cos(c.theta);
      arr[i * 3 + 1] = c.r * Math.cos(c.phi);
      arr[i * 3 + 2] = c.r * Math.sin(c.phi) * Math.sin(c.theta);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color="#67e8f9"
        size={0.045}
        transparent
        opacity={0.85}
        sizeAttenuation
      />
    </points>
  );
};

interface AtmosphereSceneProps {
  visibleLayers: Record<string, boolean>;
  windSpeed: number;
  windDirectionDeg: number;
}

const AtmosphereScene: React.FC<AtmosphereSceneProps> = ({
  visibleLayers,
  windSpeed,
  windDirectionDeg,
}) => {
  const earthRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (earthRef.current) {
      earthRef.current.rotation.y += delta * 0.05;
    }
  });

  return (
    <>
      <color attach="background" args={['#030712']} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[6, 4, 5]} intensity={1.6} color="#e0f2fe" />
      <Stars radius={70} depth={30} count={1600} factor={2.5} fade speed={0.2} />

      <group ref={earthRef}>
        <mesh>
          <sphereGeometry args={[2.0, 48, 48]} />
          <meshStandardMaterial color="#0f294a" roughness={0.75} metalness={0.15} />
        </mesh>
        <mesh>
          <sphereGeometry args={[2.008, 24, 18]} />
          <meshBasicMaterial color="#1d4ed8" wireframe transparent opacity={0.28} />
        </mesh>
      </group>

      {ATMOSPHERIC_LAYERS.map((layer) =>
        visibleLayers[layer.id] ? (
          <mesh key={layer.id}>
            <sphereGeometry args={[layer.radiusScene, 40, 40]} />
            <meshBasicMaterial
              color={layer.color}
              transparent
              opacity={layer.opacity}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ) : null
      )}

      <WindParticles windSpeed={windSpeed} windDirectionDeg={windDirectionDeg} />
      <OrbitControls enablePan={false} enableZoom enableRotate minDistance={4.2} maxDistance={14} />
    </>
  );
};

export const AtmosphericGlobe3D: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({
    troposphere: true,
    stratosphere: true,
    mesosphere: true,
    thermosphere: false,
  });
  const [windSpeed, setWindSpeed] = useState(1.2);
  const [windDirectionDeg, setWindDirectionDeg] = useState(25);

  const toggleLayer = (id: string) => {
    setVisibleLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      <div
        className={`lg:col-span-9 relative rounded-xl overflow-hidden border border-cyan-500/20 bg-[#030712] ${
          compact ? 'h-[370px] min-h-[340px]' : 'min-h-[480px] h-[540px]'
        }`}
        data-testid="r3f-atmosphere-container"
      >
        <Canvas camera={{ position: [0, 2.5, 7.2], fov: 45 }} dpr={[1, 2]}>
          <AtmosphereScene
            visibleLayers={visibleLayers}
            windSpeed={windSpeed}
            windDirectionDeg={windDirectionDeg}
          />
        </Canvas>

        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
          <span className="px-2.5 py-1 rounded-md bg-slate-950/85 border border-cyan-500/35 text-[11px] font-medium text-cyan-300 backdrop-blur">
            Three.js / R3F Atmospheric Shells
          </span>
          <span className="px-2.5 py-1 rounded-md bg-amber-950/75 border border-amber-500/35 text-[11px] text-amber-200 backdrop-blur">
            Illustrative Wind-Particle Simulation (Not Live Weather)
          </span>
        </div>
      </div>

      <div className={`lg:col-span-3 flex flex-col gap-3 ${compact ? 'lg:h-[370px] lg:overflow-y-auto pr-0.5' : ''}`}>
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
            <Wind className="w-4 h-4" />
            Wind Field Parameters
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Wind Speed Multiplier</span>
                <span className="font-mono text-cyan-300">{windSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={windSpeed}
                onChange={(e) => setWindSpeed(parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
                aria-label="Wind Speed Multiplier"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Flow Azimuth</span>
                <span className="font-mono text-cyan-300">{windDirectionDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={windDirectionDeg}
                onChange={(e) => setWindDirectionDeg(parseInt(e.target.value, 10))}
                className="w-full accent-violet-400"
                aria-label="Wind Flow Azimuth"
              />
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
            Atmospheric Shells
          </div>
          <div className="space-y-2">
            {ATMOSPHERIC_LAYERS.map((layer) => {
              const active = !!visibleLayers[layer.id];
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => toggleLayer(layer.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                    active
                      ? 'bg-slate-800/80 border-cyan-500/40 text-slate-100'
                      : 'bg-slate-900/50 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: layer.color }}
                      />
                      {layer.name}
                    </span>
                    {active ? (
                      <Eye className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{layer.altitudeRangeKm}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
