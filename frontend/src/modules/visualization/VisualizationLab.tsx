import React, { lazy, Suspense } from 'react';
import { Globe2, Orbit, Satellite, Wind } from 'lucide-react';
import type { VisualizationTab } from '../../types/platform';

const EarthGlobe3D = lazy(() =>
  import('../../visualization/earth/EarthGlobe3D').then((m) => ({ default: m.EarthGlobe3D }))
);
const CelestialExplorer3D = lazy(() =>
  import('../../visualization/celestial/CelestialExplorer3D').then((m) => ({
    default: m.CelestialExplorer3D,
  }))
);
const AtmosphericGlobe3D = lazy(() =>
  import('../../visualization/atmosphere/AtmosphericGlobe3D').then((m) => ({
    default: m.AtmosphericGlobe3D,
  }))
);
const SatelliteOrbit3D = lazy(() =>
  import('../../visualization/satellite/SatelliteOrbit3D').then((m) => ({
    default: m.SatelliteOrbit3D,
  }))
);

interface VisualizationLabProps {
  activeTab: VisualizationTab;
  onTabChange: (tab: VisualizationTab) => void;
}

const TABS: {
  id: VisualizationTab;
  title: string;
  engine: string;
  icon: React.ComponentType<{ className?: string }>;
  subtitle: string;
}[] = [
  {
    id: 'earth',
    title: 'Interactive 3D Earth',
    engine: 'CesiumJS',
    icon: Globe2,
    subtitle: '3D globe with imagery layer switching, coordinate picking, and graceful tile fallback.',
  },
  {
    id: 'celestial',
    title: '3D Celestial Explorer',
    engine: 'Three.js / R3F / Drei',
    icon: Orbit,
    subtitle: 'Solar-system-inspired 3D scene with starfield, animated orbits, and body metadata.',
  },
  {
    id: 'atmosphere',
    title: 'Atmospheric Visualization',
    engine: 'Three.js / R3F',
    icon: Wind,
    subtitle: 'Multi-shell atmospheric layers with interactive visibility and wind-particle simulation.',
  },
  {
    id: 'satellite',
    title: 'Satellite Orbit Visualization',
    engine: 'CesiumJS',
    icon: Satellite,
    subtitle: 'Sample orbital trajectories with satellite selection, speed control, and timeline scrubber.',
  },
];

export const VisualizationLab: React.FC<VisualizationLabProps> = ({
  activeTab,
  onTabChange,
}) => {
  const current = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            3D Scientific Visualization Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{current.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 shadow-sm shadow-cyan-500/10'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <Suspense
          fallback={
            <div className="glass-panel rounded-xl p-8 text-xs text-cyan-300 animate-pulse">
              Initializing 3D visualization engine...
            </div>
          }
        >
          {activeTab === 'earth' && <EarthGlobe3D />}
          {activeTab === 'celestial' && <CelestialExplorer3D />}
          {activeTab === 'atmosphere' && <AtmosphericGlobe3D />}
          {activeTab === 'satellite' && <SatelliteOrbit3D />}
        </Suspense>
      </div>
    </div>
  );
};
