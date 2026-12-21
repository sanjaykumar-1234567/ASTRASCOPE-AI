import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const AnomalyIntelligenceView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [contamination, setContamination] = useState(0.05);
  const [loading, setLoading] = useState(true);

  const load = (c = contamination) => {
    setLoading(true);
    astrascopeApi
      .getAnomalyBenchmarkV7(c)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(contamination);
  }, [contamination]);

  const atmo = data?.atmospheric;
  const planetary = data?.planetary;

  return (
    <div className="space-y-6" data-testid="anomaly-intelligence-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <AlertOctagon className="w-5 h-5 text-amber-400" />
            Scientific Anomaly Intelligence
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Cross-domain anomaly detection comparing Isolation Forest, Local Outlier Factor, One-Class SVM, and PyTorch Dense Autoencoder.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span>Contamination:</span>
          {[0.03, 0.05, 0.1].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setContamination(c)}
              className={`px-2.5 py-1 rounded border font-mono ${
                contamination === c ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {(c * 100).toFixed(0)}%
            </button>
          ))}
          <button type="button" onClick={() => load(contamination)} className="p-1.5 rounded bg-slate-800 text-slate-200">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading && <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Running multi-model anomaly benchmark...</div>}

      {!loading && atmo?.status === 'completed' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel rounded-xl p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
                Atmospheric Anomaly Model Comparison ({atmo.test_samples} Held-Out Samples)
              </div>
              <div className="h-52">
                <ModuleErrorBoundary moduleName="Anomaly Model Chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={atmo.model_summary || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="model" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                      <Bar dataKey="flagged_count" name="Flagged Candidates" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ModuleErrorBoundary>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">{atmo.limitation}</p>
            </div>

            <div className="glass-panel rounded-xl p-4 space-y-2 text-xs">
              <div className="font-semibold uppercase tracking-wider text-cyan-300">
                Planetary EuroSAT Feature Outliers ({planetary?.samples_checked || 0} Patches)
              </div>
              <div className="text-[11px] text-slate-400">{planetary?.provenance}</div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {(planetary?.top_candidates || []).slice(0, 6).map((c: any, idx: number) => (
                  <div key={idx} className="p-2 rounded bg-slate-900/70 border border-slate-800 flex justify-between">
                    <span className="font-medium text-slate-200">{c.class_name}</span>
                    <span className="font-mono text-amber-300">score: {c.anomaly_score}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-xl p-4 overflow-x-auto">
            <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
              Ranked Atmospheric Anomaly Candidates (AE Threshold: {atmo.ae_threshold_95pct})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">CO(GT)</th>
                  <th className="py-2 pr-3">AE Recon Error</th>
                  <th className="py-2 pr-3">Isolation Forest</th>
                  <th className="py-2">Model Consensus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(atmo.ranked_candidates || []).map((c: any) => (
                  <tr key={c.timestamp}>
                    <td className="py-2 pr-3 font-mono text-slate-200">{c.timestamp}</td>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{c.co_gt}</td>
                    <td className="py-2 pr-3 font-mono text-amber-300">{c.ae_reconstruction_error}</td>
                    <td className="py-2 pr-3 font-mono text-violet-300">{c.iso_score}</td>
                    <td className="py-2 font-mono text-emerald-300">{c.flagged_by_count} / 4 models</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
