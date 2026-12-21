import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Maximize2, Minimize2, Wind } from 'lucide-react';
import { astrascopeApi, type ExperimentRunV2 } from '../../services/api';
import type { DatasetItem, ModelItem, NavSection } from '../../types/platform';
import { AtmosphericGlobe3D } from '../../visualization/atmosphere/AtmosphericGlobe3D';

interface AtmosphericViewProps {
  datasets: DatasetItem[];
  models: ModelItem[];
  onNavigate?: (section: NavSection) => void;
}

export const AtmosphericView: React.FC<AtmosphericViewProps> = ({ datasets, models, onNavigate }) => {
  const [latestRun, setLatestRun] = useState<ExperimentRunV2 | null>(null);
  const [expanded3D, setExpanded3D] = useState(false);
  const atmoDatasets = datasets.filter((d) => d.domain === 'atmospheric');
  const atmoModels = models.filter((m) => m.domain === 'atmospheric');

  useEffect(() => {
    astrascopeApi
      .getExperimentsV2('atmospheric')
      .then((runs) => {
        if (runs.length > 0) {
          return astrascopeApi.getExperimentDetailV2(runs[0].run_key).then(setLatestRun);
        }
        return undefined;
      })
      .catch(() => setLatestRun(null));
  }, []);

  const rawSeries =
    latestRun?.artifacts?.actual_vs_predicted ||
    latestRun?.artifacts?.series_sample ||
    [];
  const forecastSeries = rawSeries.map((pt: any) => ({
    ...pt,
    predicted: pt.predicted ?? pt.xgboost ?? pt.lstm ?? pt.ridge,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Wind className="w-5 h-5 text-sky-400" />
            Atmospheric Intelligence
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Multi-layer atmospheric shell visualization, historical UCI Air Quality forecasting, and causal reliability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded3D((e) => !e)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
        >
          {expanded3D ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {expanded3D ? 'Compact 3D' : 'Expand 3D'}
        </button>
      </div>

      {/* Above-the-fold Atmospheric ML/DL Summary & Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="glass-panel rounded-xl p-3.5 border-sky-500/30">
          <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">Causal Forecasting (t+1h)</div>
          <div className="text-sm font-bold text-white mt-0.5">Transformer (0.6105) · TCN (0.8287) · XGB</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Leak-free multi-seed UCI Air Quality splits</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 border-emerald-500/30">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">Uncertainty &amp; Anomalies</div>
          <div className="text-sm font-bold text-white mt-0.5">90% Conformal Coverage · 4 Spike Detectors</div>
          <div className="text-[11px] text-slate-400 mt-0.5">IsolationForest, LOF, One-Class SVM, PyTorch AE</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 flex flex-col justify-between">
          <div className="text-[10px] uppercase tracking-wider text-violet-300 font-semibold">Atmospheric Research Labs</div>
          <div className="flex flex-wrap gap-2 mt-1.5">
            {onNavigate && (
              <>
                <button type="button" onClick={() => onNavigate('atmospheric-research')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 hover:bg-sky-500/30">
                  Research Lab <ArrowRight className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => onNavigate('forecast-reliability')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700">
                  Reliability <ArrowRight className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => onNavigate('anomaly-intelligence')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700">
                  Anomalies <ArrowRight className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={expanded3D ? '' : 'max-h-[340px] overflow-hidden rounded-xl'}>
        <AtmosphericGlobe3D />
      </div>

      {forecastSeries.length > 0 && latestRun && (
        <div className="glass-panel rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Historical UCI Air Quality Forecast — {latestRun.architecture}
              </h3>
              <p className="text-[11px] text-slate-400">
                Held-out chronological test split (MAE: {latestRun.metrics.mae} · RMSE: {latestRun.metrics.rmse} · R²: {latestRun.metrics.r2}). Single-station historical sensor data, not global climate prediction.
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="timestamp" stroke="#94a3b8" fontSize={10} tick={false} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }} />
                <Legend />
                <Line type="monotone" dataKey="actual" stroke="#22d3ee" dot={false} name="Actual CO(GT)" strokeWidth={2} />
                <Line type="monotone" dataKey="predicted" stroke="#f59e0b" dot={false} name="Forecast" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            Atmospheric Model Scaffolds
          </h3>
          {atmoModels.map((m) => (
            <div key={m.slug} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs">
              <div className="font-medium text-slate-100">{m.name}</div>
              <div className="text-[11px] text-slate-400 mt-1">{m.description}</div>
              <div className="mt-2 flex gap-2 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-300">{m.framework}</span>
                <span className="px-2 py-0.5 rounded bg-amber-950/60 text-amber-200">{m.status}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
            Atmospheric Sample Datasets
          </h3>
          {atmoDatasets.map((d) => (
            <div key={d.slug} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs">
              <div className="font-medium text-slate-100">{d.name}</div>
              <div className="text-[11px] text-slate-400 mt-1">{d.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
