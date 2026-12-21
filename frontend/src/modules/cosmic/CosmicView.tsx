import React, { useEffect, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { ArrowRight, Maximize2, Minimize2, RefreshCw, Sparkles } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';
import type { DatasetItem, ModelItem, NavSection } from '../../types/platform';
import { DeepSpaceObservatory3D } from '../../visualization/celestial/DeepSpaceObservatory3D';

const Plot = createPlotlyComponent(Plotly);

interface CosmicViewProps {
  datasets: DatasetItem[];
  models: ModelItem[];
  onNavigate?: (section: NavSection) => void;
}

export const CosmicView: React.FC<CosmicViewProps> = ({ datasets, models, onNavigate }) => {
  const [galaxyStatus, setGalaxyStatus] = useState<Record<string, any> | null>(null);
  const [discovery, setDiscovery] = useState<Record<string, any> | null>(null);
  const [loadingExt, setLoadingExt] = useState(false);
  const [expanded3D, setExpanded3D] = useState(false);

  const cosmicDatasets = datasets.filter((d) => d.domain === 'cosmic');
  const cosmicModels = models.filter((m) => m.domain === 'cosmic');

  const loadDiscovery = (includeExternal = false) => {
    setLoadingExt(true);
    astrascopeApi
      .getCosmicDiscoveryV4(includeExternal)
      .then(setDiscovery)
      .catch(() => setDiscovery(null))
      .finally(() => setLoadingExt(false));
  };

  useEffect(() => {
    astrascopeApi.getGalaxy10StatusV3().then(setGalaxyStatus).catch(() => setGalaxyStatus(null));
    loadDiscovery(false);
  }, []);

  const sdssSamples: Array<Record<string, any>> = discovery?.connectors?.sdss_dr18?.samples || [];
  const mastInfo = discovery?.connectors?.mast_jwst || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-400" />
            Cosmic Intelligence — Deep-Space Observatory
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Dedicated deep-space 3D observatory, Galaxy10 SDSS (`21,785` images), trained `CosmicViTBaseline` &amp; `CosmicConvAutoencoder`, and SDSS DR18 / MAST discovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded3D((e) => !e)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            {expanded3D ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {expanded3D ? 'Compact 3D' : 'Expand 3D'}
          </button>
          <button
            type="button"
            onClick={() => loadDiscovery(true)}
            disabled={loadingExt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200 hover:bg-violet-500/30 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingExt ? 'animate-spin' : ''}`} />
            Query SDSS DR18 &amp; MAST/JWST
          </button>
        </div>
      </div>

      {/* Above-the-fold Cosmic ML/DL Summary & Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="glass-panel rounded-xl p-3.5 border-emerald-500/30">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">Galaxy10 SDSS (Verified)</div>
          <div className="text-sm font-bold text-white mt-0.5">
            {galaxyStatus?.sdss_alternative?.validation?.total_records?.toLocaleString() || '21,785'} Galaxies · 10 Classes
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            DECaLS: {galaxyStatus?.status || 'checking'} ({galaxyStatus?.progress_pct ?? 0}%)
          </div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 border-cyan-500/30">
          <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">Trained Cosmic Models</div>
          <div className="text-sm font-bold text-white mt-0.5">CosmicViT (35.75%) · ConvAE (0.01032)</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {cosmicModels.filter((m) => m.status.startsWith('trained')).length} trained checkpoints · 1 DECaLS scaffold
          </div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 flex flex-col justify-between">
          <div className="text-[10px] uppercase tracking-wider text-violet-300 font-semibold">Deep-Space ML/DL Labs</div>
          <div className="flex flex-wrap gap-2 mt-1.5">
            {onNavigate && (
              <>
                <button type="button" onClick={() => onNavigate('cosmic-dl')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200 hover:bg-violet-500/30">
                  Cosmic DL Lab <ArrowRight className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => onNavigate('research-agent')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700">
                  Hypotheses <ArrowRight className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <ModuleErrorBoundary moduleName="Deep-Space Observatory">
        <DeepSpaceObservatory3D compact={!expanded3D} sdssObjects={sdssSamples} mastStatus={mastInfo} />
      </ModuleErrorBoundary>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 glass-panel rounded-xl p-4">
          <div className="text-sm font-semibold text-white mb-1">
            Illustrative Stellar Temperature vs. Luminosity Sample (Plotly.js)
          </div>
          <p className="text-[11px] text-slate-400 mb-3">
            Reference spectral classes for scientific plotting — explicitly labeled illustrative, not live survey telemetry.
          </p>
          <div className="h-64 w-full">
            <ModuleErrorBoundary moduleName="Plotly Stellar Plot">
              <Plot
                data={[
                  {
                    x: [5778, 3500, 9940, 28000, 4500, 7200],
                    y: [1.0, 0.04, 25.4, 15000, 0.25, 5.2],
                    text: ['G2V (Sol-like)', 'M2V', 'A0V', 'B1V', 'K5V', 'F0V'],
                    mode: 'markers',
                    type: 'scatter',
                    marker: {
                      size: [14, 10, 14, 16, 11, 13],
                      color: ['#fbbf24', '#ef4444', '#e2e8f0', '#60a5fa', '#fb923c', '#fef08a'],
                    },
                  },
                ]}
                layout={{
                  autosize: true,
                  paper_bgcolor: 'rgba(0,0,0,0)',
                  plot_bgcolor: 'rgba(7,12,28,0.65)',
                  margin: { l: 55, r: 20, t: 10, b: 45 },
                  font: { color: '#cbd5e1', size: 11 },
                  xaxis: {
                    title: { text: 'Effective Temperature (K)' },
                    autorange: 'reversed',
                    gridcolor: '#1e293b',
                  },
                  yaxis: {
                    title: { text: 'Luminosity (L☉)' },
                    type: 'log',
                    gridcolor: '#1e293b',
                  },
                }}
                useResizeHandler
                style={{ width: '100%', height: '100%' }}
                config={{ displayModeBar: false, responsive: true }}
              />
            </ModuleErrorBoundary>
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-xl p-4 space-y-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
              Astronomical Archive Connectors (SDSS DR18 &amp; MAST/JWST)
            </h3>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-100">SDSS DR18 SkyServer</span>
                  <span className="font-mono text-cyan-300">
                    {discovery?.connectors?.sdss_dr18?.status || 'ready_on_demand'}
                  </span>
                </div>
                {sdssSamples.length > 0 && (
                  <div className="mt-1 text-[11px] text-emerald-300">
                    Loaded {sdssSamples.length} catalog records (switch to Deep-Space Survey tab above to inspect).
                  </div>
                )}
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-100">STScI MAST JWST Archive</span>
                  <span className="font-mono text-cyan-300">{mastInfo?.status || 'ready_on_demand'}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
              Galaxy10 DECaLS Acquisition &amp; Readiness
            </h3>
            {galaxyStatus && (
              <div className="space-y-2 mb-2">
                <div className="p-3 rounded-lg bg-slate-900/70 border border-amber-500/30 text-xs">
                  <div className="font-medium text-amber-200">
                    Galaxy10 DECaLS: {galaxyStatus.status} ({galaxyStatus.progress_pct ?? 0}%)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {galaxyStatus.file_exists
                      ? `Validated ${galaxyStatus.actual_bytes} bytes`
                      : `Partial: ${((galaxyStatus.partial_bytes || 0) / 1e6).toFixed(2)} MB / ${(galaxyStatus.expected_bytes / 1e9).toFixed(2)} GB`}
                  </div>
                </div>
                {galaxyStatus.sdss_alternative && (
                  <div className="p-3 rounded-lg bg-slate-900/70 border border-emerald-500/30 text-xs">
                    <div className="font-medium text-emerald-300">
                      Galaxy10 SDSS: {galaxyStatus.sdss_alternative.status} ({galaxyStatus.sdss_alternative.validation?.total_records?.toLocaleString() || 0} records)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      SHA-256 Verified: {String(galaxyStatus.sdss_alternative.sha256 || '').slice(0, 14)}... · Model Training: {galaxyStatus.sdss_alternative.model_training_available ? 'Available' : 'Unavailable'}
                    </div>
                  </div>
                )}
              </div>
            )}
            {cosmicModels.map((m) => (
              <div key={m.slug} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-xs mb-2">
                <div className="font-medium text-slate-100">{m.name}</div>
                <div className="mt-1 flex gap-2 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300">{m.framework}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-950/60 text-amber-200">{m.status}</span>
                </div>
              </div>
            ))}
            {cosmicDatasets.map((d) => (
              <div key={d.slug} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-xs">
                <div className="font-medium text-slate-100">{d.name}</div>
                <div className="text-[11px] text-slate-400 mt-1">{d.description}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
