import React from 'react';
import {
  Activity,
  ArrowRight,
  Database,
  Eye,
  Flame,
  FlaskConical,
  Globe2,
  Microscope,
  Network,
  Orbit,
  Satellite,
  Server,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DatasetItem,
  ExperimentItem,
  HealthStatus,
  ModelItem,
  NavSection,
  PlatformMetadata,
  VisualizationTab,
} from '../../types/platform';

interface CommandCenterViewProps {
  health: HealthStatus | null;
  metadata: PlatformMetadata | null;
  datasets: DatasetItem[];
  models: ModelItem[];
  experiments: ExperimentItem[];
  onOpenVisualization: (tab: VisualizationTab) => void;
  onNavigate: (section: NavSection) => void;
}

const REFERENCE_ATMOSPHERE_PROFILE = [
  { altitudeKm: 0, tempK: 288, label: 'Surface' },
  { altitudeKm: 12, tempK: 217, label: 'Tropopause' },
  { altitudeKm: 30, tempK: 227, label: 'Mid-Stratosphere' },
  { altitudeKm: 50, tempK: 271, label: 'Stratopause' },
  { altitudeKm: 85, tempK: 187, label: 'Mesopause' },
];

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  health,
  metadata,
  datasets,
  models,
  experiments,
  onOpenVisualization,
  onNavigate,
}) => {
  const cards: {
    tab: VisualizationTab;
    title: string;
    engine: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }[] = [
    {
      tab: 'earth',
      title: 'Interactive 3D Earth',
      engine: 'CesiumJS',
      desc: 'Globe rotation, imagery layer switcher, coordinate picker & fallback grid.',
      icon: Globe2,
      accent: 'text-cyan-400',
    },
    {
      tab: 'celestial',
      title: '3D Celestial Explorer',
      engine: 'Three.js · R3F · Drei',
      desc: 'Starfield, Sun & planets, animated orbits, and illustrative body metadata.',
      icon: Sparkles,
      accent: 'text-violet-400',
    },
    {
      tab: 'atmosphere',
      title: 'Atmospheric Visualization',
      engine: 'Three.js · R3F',
      desc: 'Multi-layer shells with visibility toggles & wind-particle simulation.',
      icon: Wind,
      accent: 'text-sky-400',
    },
    {
      tab: 'satellite',
      title: 'Satellite Orbit Visualization',
      engine: 'CesiumJS',
      desc: 'Sample trajectories, satellite selection, playback speed & timeline.',
      icon: Satellite,
      accent: 'text-blue-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="glass-panel rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-[11px] font-medium text-cyan-300 mb-3">
              <Orbit className="w-3.5 h-3.5" />
              {metadata?.phase || 'Phase 10: Universal & Planetary Scientific Intelligence'}
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
              ASTRASCOPE AI — Universal &amp; Planetary Intelligence
            </h1>
            <p className="text-sm text-slate-300 mt-1.5 max-w-2xl">
              Unified scientific intelligence platform integrating Cosmic, Planetary, and
              Atmospheric domains with interactive 3D visualization engines and a FastAPI +
              SQLite research registry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVisualization('earth')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition shrink-0"
          >
            Launch 3D Visualization Lab
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Platform Status Metrics (Verified Backend Counts) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Backend Service</span>
            <Server className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-lg font-bold text-white">
            {health ? 'Connected' : 'Offline / Standalone'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {health ? `SQLite: ${health.database_connected ? 'Healthy' : 'Error'}` : 'Start FastAPI on :8000'}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Cataloged Datasets</span>
            <Database className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-lg font-bold text-white">{datasets.length}</div>
          <div className="text-[11px] text-slate-400 mt-1">Real acquired &amp; reference datasets</div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Registered Models</span>
            <Sparkles className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-lg font-bold text-white">{models.length}</div>
          <div className="text-[11px] text-slate-400 mt-1">Trained &amp; scaffold ML/DL architectures</div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Tracked Experiments</span>
            <FlaskConical className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-white">{experiments.length}</div>
          <div className="text-[11px] text-slate-400 mt-1">Reproducible Phase 2–10 runs</div>
        </div>
      </section>

      {/* Scientific Intelligence & Operational Quick-Access */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Scientific AI, Evidence Fusion &amp; Operations Hub
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            {
              id: 'disaster-intelligence' as NavSection,
              title: 'Disaster Intelligence',
              meta: 'Sentinel-2 L2A GeoTIFFs · NDVI/NDWI/NBR',
              icon: Flame,
              accent: 'text-amber-400',
            },
            {
              id: 'cross-domain' as NavSection,
              title: 'Cross-Domain Intel',
              meta: 'Spatiotemporal Evidence Fusion',
              icon: Network,
              accent: 'text-cyan-400',
            },
            {
              id: 'explainable-ai' as NavSection,
              title: 'Explainable AI Lab',
              meta: 'Propagated Uncertainty & Grad-CAM',
              icon: Eye,
              accent: 'text-emerald-400',
            },
            {
              id: 'research-agent' as NavSection,
              title: 'Research Agent',
              meta: 'Tool-Grounded Hypothesis Testing',
              icon: Microscope,
              accent: 'text-violet-400',
            },
            {
              id: 'operational-center' as NavSection,
              title: 'Operations Center',
              meta: 'Live Providers & Inference Logs',
              icon: Activity,
              accent: 'text-sky-400',
            },
            {
              id: 'dataset-observatory' as NavSection,
              title: 'Dataset Observatory',
              meta: 'Galaxy10 SDSS · EuroSAT · UCI',
              icon: Database,
              accent: 'text-blue-400',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="glass-panel glass-panel-hover rounded-xl p-3.5 text-left flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-4 h-4 ${item.accent}`} />
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{item.meta}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Visualization PoC Launchers */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Phase 1 — 3D Visualization Proofs of Concept
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.tab}
                type="button"
                onClick={() => onOpenVisualization(card.tab)}
                className="glass-panel glass-panel-hover rounded-xl p-4 text-left flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Icon className={`w-5 h-5 ${card.accent}`} />
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                      {card.engine}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white">{card.title}</div>
                  <p className="text-xs text-slate-400 mt-1">{card.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-cyan-400">
                  Open Interactive View
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Domain Architecture + Reference Profile Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 glass-panel rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Integrated Intelligence Domains</h3>
          <div className="space-y-2.5">
            {[
              {
                id: 'cosmic' as NavSection,
                title: 'Cosmic Intelligence',
                desc: 'Celestial object classification, galaxy discovery & anomaly detection.',
                color: 'border-violet-500/40',
              },
              {
                id: 'planetary' as NavSection,
                title: 'Planetary Intelligence',
                desc: 'Satellite imagery, Earth observation & environmental change detection.',
                color: 'border-cyan-500/40',
              },
              {
                id: 'atmospheric' as NavSection,
                title: 'Atmospheric Intelligence',
                desc: 'Atmospheric observations, air quality, weather & climate forecasting.',
                color: 'border-blue-500/40',
              },
            ].map((dom) => (
              <button
                key={dom.id}
                type="button"
                onClick={() => onNavigate(dom.id)}
                className={`w-full text-left p-3 rounded-lg bg-slate-900/60 hover:bg-slate-800/70 border ${dom.color} transition`}
              >
                <div className="text-xs font-semibold text-slate-100">{dom.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{dom.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 glass-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Standard Atmosphere Temperature Profile
              </h3>
              <p className="text-[11px] text-slate-400">
                Static reference profile (Recharts) — illustrative baseline, not live sensor feed
              </p>
            </div>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REFERENCE_ATMOSPHERE_PROFILE}>
                <defs>
                  <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[150, 310]} unit=" K" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070c1c',
                    borderColor: '#1e293b',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="tempK"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#tempGrad)"
                  name="Reference Temp (K)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
