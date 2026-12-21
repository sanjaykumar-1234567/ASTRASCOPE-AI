import React, { useEffect, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const ForecastReliabilityView: React.FC = () => {
  const [horizon, setHorizon] = useState<number>(1);
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    astrascopeApi
      .getAtmosphericReliabilityV3(horizon)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reliability benchmark'))
      .finally(() => setLoading(false));
  }, [horizon]);

  const models: any[] = data?.models || [];
  const series: any[] = data?.series_sample || [];
  const chartComparison = models.map((m) => ({
    name: m.architecture.replace(` (t+${horizon}h)`, ''),
    mae: m.metrics?.mae,
    rmse: m.metrics?.rmse,
    r2: m.metrics?.r2,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            Atmospheric Forecast Reliability Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Strictly causal multi-horizon evaluation (Persistence, Ridge, XGBoost, LSTM) on identical held-out chronological timestamps with 90% split-conformal intervals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400" />
          {[1, 3, 6].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono transition ${
                horizon === h
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              t+{h}h
            </button>
          ))}
        </div>
      </div>

      <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 flex items-start gap-3 text-xs text-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Scientific Scope Notice:</span> Single-station historical UCI Air Quality sensor measurements (Milan, Italy) — not global atmospheric coverage. Longer horizons (e.g. t+6h) exhibit substantially lower R² without external meteorological boundary inputs.
        </div>
      </div>

      {loading ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">
          Running controlled causal benchmark for t+{horizon}h...
        </div>
      ) : error ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-rose-300">{error}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {models.map((m) => (
              <div key={m.model_slug} className="glass-panel rounded-xl p-4 text-xs">
                <div className="font-semibold text-white">{m.architecture}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono">
                  <div className="p-2 rounded bg-slate-900/70">
                    <div className="text-[10px] text-slate-400">MAE / RMSE</div>
                    <div className="text-cyan-300">
                      {m.metrics?.mae ?? '—'} / {m.metrics?.rmse ?? '—'}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-slate-900/70">
                    <div className="text-[10px] text-slate-400">R² / 90% COV</div>
                    <div className="text-violet-300">
                      {m.metrics?.r2 ?? '—'} /{' '}
                      {m.metrics?.empirical_test_coverage != null
                        ? `${(m.metrics.empirical_test_coverage * 100).toFixed(1)}%`
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 glass-panel rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                Model Error Comparison (t+{horizon}h · Eval Hash: {data?.eval_sample_hash})
              </h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }} />
                    <Legend />
                    <Bar dataKey="mae" fill="#22d3ee" name="MAE" />
                    <Bar dataKey="rmse" fill="#a855f7" name="RMSE" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-7 glass-panel rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-3">
                Actual vs. XGBoost Causal Forecast + 90% Conformal Band (t+{horizon}h)
              </h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="timestamp" stroke="#94a3b8" fontSize={10} tick={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }} />
                    <Legend />
                    <Area type="monotone" dataKey="xgb_upper_90" stroke="none" fill="#06b6d4" fillOpacity={0.14} name="90% Upper" />
                    <Line type="monotone" dataKey="actual" stroke="#22d3ee" dot={false} strokeWidth={2} name="Actual CO(GT)" />
                    <Line type="monotone" dataKey="xgboost" stroke="#f59e0b" dot={false} strokeWidth={2} name="XGBoost Forecast" />
                    <Line type="monotone" dataKey="persistence" stroke="#64748b" dot={false} strokeDasharray="4 4" name="Persistence" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
