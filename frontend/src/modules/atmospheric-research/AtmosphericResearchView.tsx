import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Play, RefreshCw, Wind } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const AtmosphericResearchView: React.FC = () => {
  const [horizon, setHorizon] = useState<'1h' | '3h' | '6h'>('1h');
  const [summary, setSummary] = useState<Record<string, any> | null>(null);
  const [jobMsg, setJobMsg] = useState<string | null>(null);

  const load = (h = horizon) => {
    astrascopeApi.getAtmosphericSummaryV7(h).then(setSummary).catch(() => setSummary(null));
  };

  useEffect(() => {
    load(horizon);
  }, [horizon]);

  const handleTrain = async (taskName: 'atmospheric_tcn' | 'atmospheric_transformer') => {
    setJobMsg(`Queuing ${taskName} (${horizon})...`);
    try {
      const hNum = Number(horizon.replace('h', ''));
      const res = await astrascopeApi.startTrainingJobV7({
        task_name: taskName,
        horizon: hNum,
        epochs: 6,
        seed: 42,
      });
      setJobMsg(`Job ${res.job_uid}: ${res.status}`);
    } catch (err) {
      setJobMsg(err instanceof Error ? err.message : 'Training trigger failed');
    }
  };

  const runs: any[] = summary?.runs || [];
  const chartData = runs.map((r) => ({
    name: r.architecture,
    mae: r.metrics?.mae || 0,
    rmse: r.metrics?.rmse || 0,
    r2: r.metrics?.r2 || 0,
  }));

  return (
    <div className="space-y-6" data-testid="atmospheric-research-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Wind className="w-5 h-5 text-sky-400" />
            Atmospheric AI Research Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Strictly causal multi-horizon UCI Air Quality comparison: Persistence, Ridge, XGBoost, LSTM, Temporal Convolutional Network (TCN), and Transformer.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['1h', '3h', '6h'] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono ${
                horizon === h ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              t+{h}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleTrain('atmospheric_tcn')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
          >
            <Play className="w-3.5 h-3.5" /> Train TCN
          </button>
          <button
            type="button"
            onClick={() => handleTrain('atmospheric_transformer')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Play className="w-3.5 h-3.5" /> Train Transformer
          </button>
          <button
            type="button"
            onClick={() => load(horizon)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {jobMsg && <div className="glass-panel rounded-xl p-3 text-xs font-mono text-cyan-200">{jobMsg}</div>}

      {summary?.warning && (
        <div className="glass-panel rounded-xl p-3 text-xs text-amber-300 border-amber-500/30">
          {summary.warning}
        </div>
      )}

      <div className="glass-panel rounded-xl p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          Causal Forecast Error Comparison (MAE &amp; RMSE — Lower is Better)
        </div>
        <div className="h-60">
          <ModuleErrorBoundary moduleName="Atmospheric Research Chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                <Bar dataKey="mae" name="MAE" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="rmse" name="RMSE" fill="#a78bfa" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ModuleErrorBoundary>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Model Architecture</th>
              <th className="py-2 pr-3">MAE</th>
              <th className="py-2 pr-3">RMSE</th>
              <th className="py-2 pr-3">R²</th>
              <th className="py-2 pr-3">90% Interval Coverage</th>
              <th className="py-2">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {runs.map((r) => (
              <tr key={r.run_key}>
                <td className="py-2 pr-3 font-medium text-slate-100">{r.architecture}</td>
                <td className="py-2 pr-3 font-mono text-cyan-300">{r.metrics?.mae ?? '—'}</td>
                <td className="py-2 pr-3 font-mono text-violet-300">{r.metrics?.rmse ?? '—'}</td>
                <td className="py-2 pr-3 font-mono text-emerald-300">{r.metrics?.r2 ?? '—'}</td>
                <td className="py-2 pr-3 font-mono text-slate-200">
                  {r.metrics?.empirical_test_coverage !== undefined
                    ? `${(r.metrics.empirical_test_coverage * 100).toFixed(1)}%`
                    : '—'}
                </td>
                <td className="py-2 font-mono text-slate-400">{r.duration_seconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
