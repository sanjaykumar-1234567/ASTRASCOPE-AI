import React, { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Satellite } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

type SpacecraftType = 'eo_sat' | 'comms_sat' | 'cubesat' | 'telescope' | 'solar_craft';

const SPACECRAFT_TYPES: { id: SpacecraftType; label: string; desc: string }[] = [
  { id: 'eo_sat', label: 'Generic EO Satellite', desc: 'Nadir optical sensor bus with dual deployable solar arrays.' },
  { id: 'comms_sat', label: 'Communication Satellite', desc: 'High-gain parabolic dish reflectors and wide solar wings.' },
  { id: 'cubesat', label: 'CubeSat (3U)', desc: 'Compact 10×10×30 cm standardized research nanosatellite form.' },
  { id: 'telescope', label: 'Space Telescope', desc: 'Baffled optical tube assembly with sunshield and solar array.' },
  { id: 'solar_craft', label: 'Solar-Panel Spacecraft', desc: 'Articulated high-power photovoltaic wing demonstrator.' },
];

const SpacecraftMesh: React.FC<{ kind: SpacecraftType; panelAngleDeg: number; showWireframe: boolean }> = ({
  kind,
  panelAngleDeg,
  showWireframe,
}) => {
  const rad = THREE.MathUtils.degToRad(panelAngleDeg);
  const busArgs: [number, number, number] =
    kind === 'cubesat' ? [0.5, 1.4, 0.5] : kind === 'telescope' ? [0.9, 2.2, 0.9] : [1.0, 1.2, 1.0];

  return (
    <group>
      {/* Main Spacecraft Bus */}
      <mesh>
        {kind === 'telescope' ? <cylinderGeometry args={[0.55, 0.6, 2.2, 24]} /> : <boxGeometry args={busArgs} />}
        <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} wireframe={showWireframe} />
      </mesh>

      {/* Thermal Foil Accent */}
      <mesh position={[0, -busArgs[1] * 0.25, busArgs[2] * 0.51]}>
        <planeGeometry args={[busArgs[0] * 0.7, busArgs[1] * 0.4]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.8} roughness={0.2} wireframe={showWireframe} />
      </mesh>

      {/* Articulated Solar Panel Wings */}
      <group position={[-busArgs[0] * 0.5 - 1.35, 0, 0]} rotation={[rad, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.4, 0.05, 0.9]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.4} roughness={0.25} wireframe={showWireframe} />
        </mesh>
      </group>
      <group position={[busArgs[0] * 0.5 + 1.35, 0, 0]} rotation={[rad, 0, 0]}>
        <mesh>
          <boxGeometry args={[2.4, 0.05, 0.9]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.4} roughness={0.25} wireframe={showWireframe} />
        </mesh>
      </group>

      {/* Payload Sensor / Dish */}
      {kind === 'comms_sat' ? (
        <mesh position={[0, busArgs[1] * 0.5 + 0.35, 0]} rotation={[0.4, 0, 0]}>
          <coneGeometry args={[0.65, 0.4, 24, 1, true]} />
          <meshStandardMaterial color="#e2e8f0" side={THREE.DoubleSide} wireframe={showWireframe} />
        </mesh>
      ) : (
        <mesh position={[0, -busArgs[1] * 0.5 - 0.2, 0]}>
          <cylinderGeometry args={[0.25, 0.32, 0.35, 20]} />
          <meshStandardMaterial color="#22d3ee" metalness={0.5} roughness={0.2} wireframe={showWireframe} />
        </mesh>
      )}
    </group>
  );
};

export const SpacecraftExplorerView: React.FC = () => {
  const [kind, setKind] = useState<SpacecraftType>('eo_sat');
  const [panelAngle, setPanelAngle] = useState(15);
  const [wireframe, setWireframe] = useState(false);
  const [missions, setMissions] = useState<any[]>([]);

  useEffect(() => {
    astrascopeApi
      .getSatelliteMissionsV4(60, 10)
      .then((res) => setMissions(res.satellites || []))
      .catch(() => setMissions([]));
  }, []);

  const activeSpec = SPACECRAFT_TYPES.find((s) => s.id === kind) || SPACECRAFT_TYPES[0];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Satellite className="w-5 h-5 text-cyan-400" />
          Satellite &amp; Spacecraft Model Explorer
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Multi-component procedural spacecraft geometry with articulated solar arrays, paired with real SGP4 NORAD tracking parameters. Generic meshes are illustrative, not CAD reconstructions of named satellites.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 glass-panel rounded-xl p-4 space-y-3 text-xs">
          <div className="font-semibold uppercase tracking-wider text-cyan-300">Spacecraft Class</div>
          <div className="space-y-1.5">
            {SPACECRAFT_TYPES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setKind(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border ${
                  kind === s.id ? 'bg-cyan-500/15 border-cyan-400 text-cyan-100' : 'bg-slate-900/60 border-slate-800 text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between mb-1"><span>Solar Panel Gimbal</span><span className="font-mono text-cyan-300">{panelAngle}°</span></div>
            <input type="range" min={-90} max={90} value={panelAngle} onChange={(e) => setPanelAngle(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className="w-full py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-200"
          >
            {wireframe ? 'Solid Shading' : 'Wireframe Mode'}
          </button>

          <p className="text-[11px] text-slate-400">{activeSpec.desc}</p>
        </div>

        <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-cyan-500/20 bg-[#030712] min-h-[420px] h-[460px]" data-testid="spacecraft-viewport">
          <ModuleErrorBoundary moduleName="Spacecraft 3D Viewport">
            <Canvas camera={{ position: [3.2, 2.2, 4.0], fov: 45 }} dpr={[1, 2]}>
              <color attach="background" args={['#030712']} />
              <ambientLight intensity={0.45} />
              <directionalLight position={[5, 6, 4]} intensity={1.7} />
              <SpacecraftMesh kind={kind} panelAngleDeg={panelAngle} showWireframe={wireframe} />
              <OrbitControls makeDefault />
            </Canvas>
          </ModuleErrorBoundary>
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/85 border border-amber-500/35 text-[11px] text-amber-200">
            Generic Procedural Spacecraft Geometry
          </div>
        </div>

        <div className="lg:col-span-3 glass-panel rounded-xl p-4 text-xs space-y-2">
          <div className="font-semibold uppercase tracking-wider text-violet-300">
            Connected SGP4 Tracking ({missions.length})
          </div>
          {missions.map((m) => (
            <div key={m.norad_id} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
              <div className="font-medium text-slate-100">{m.name}</div>
              <div className="font-mono text-[10px] text-cyan-300">
                Alt {m.current_position.alt_km} km · Inc {m.inclination_deg}°
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                Footprint {m.current_position.footprint_radius_km} km
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
