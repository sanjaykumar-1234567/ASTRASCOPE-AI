import React, { useEffect, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { Eye } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

const Plot = createPlotlyComponent(Plotly);

export const ExplainableAIView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    astrascopeApi
      .getXaiResearchV7()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load XAI summary'))
      .finally(() => setLoading(false));
  }, []);

  const gradcams: any[] = data?.gradcam_explanations || [];
  const uncertainty: any[] = data?.conformal_uncertainty || [];
  const pca = data?.pca_embedding;
  const points: any[] = pca?.points || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Eye className="w-5 h-5 text-violet-400" />
          Explainable Scientific AI Observatory
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Real Grad-CAM overlays, conformal uncertainty intervals, and PCA feature embeddings from completed experiments.
        </p>
      </div>

      {loading && <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Loading XAI artifacts...</div>}
      {!loading && error && <div className="glass-panel rounded-xl p-4 text-xs text-rose-300">{error}</div>}

      {!loading && data && (
        <>
          {data?.uncertainty_propagation?.status === 'completed' && (
            <div className="glass-panel rounded-xl p-4 text-xs space-y-2 border-emerald-500/30">
              <div className="font-semibold uppercase tracking-wider text-emerald-300">
                Propagated Multi-Model Uncertainty (Coverage: {(data.uncertainty_propagation.propagated_interval_coverage * 100).toFixed(1)}%)
              </div>
              <div className="text-[11px] text-slate-400">{data.uncertainty_propagation.method_distinction}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Obs Noise σ</div>
                  <div className="text-cyan-300">{data.uncertainty_propagation.uncertainty_components?.observation_measurement_sigma}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Conformal q90</div>
                  <div className="text-violet-300">±{data.uncertainty_propagation.uncertainty_components?.conformal_predictive_q90}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Ensemble Disagreement</div>
                  <div className="text-amber-300">{data.uncertainty_propagation.uncertainty_components?.mean_cross_model_disagreement}</div>
                </div>
                <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Total Propagated U</div>
                  <div className="text-emerald-300">±{data.uncertainty_propagation.uncertainty_components?.mean_total_propagated_u}</div>
                </div>
              </div>
            </div>
          )}

          {pca && points.length > 0 && (
            <div className="glass-panel rounded-xl p-4">
              <div className="text-sm font-semibold text-white mb-1">
                PCA Feature Embedding &amp; Anomaly Detection — {pca.dataset}
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                Explained Variance Ratio: {(pca.explained_variance_ratio || []).join(', ')} · Detected Outliers: {pca.anomaly_count}
              </p>
              <div className="h-64 w-full">
                <ModuleErrorBoundary moduleName="PCA Embedding Plot">
                  <Plot
                    data={[
                      {
                        x: points.map((pt) => pt.pc1),
                        y: points.map((pt) => pt.pc2),
                        text: points.map((pt) => `${pt.label} (anom: ${pt.anomaly_score})`),
                        mode: 'markers',
                        type: 'scatter',
                        marker: {
                          size: points.map((pt) => (pt.is_anomaly ? 12 : 8)),
                          color: points.map((pt) => (pt.is_anomaly ? '#f59e0b' : '#22d3ee')),
                        },
                      },
                    ]}
                    layout={{
                      autosize: true,
                      paper_bgcolor: 'rgba(0,0,0,0)',
                      plot_bgcolor: 'rgba(7,12,28,0.65)',
                      margin: { l: 45, r: 20, t: 10, b: 40 },
                      font: { color: '#cbd5e1', size: 11 },
                      xaxis: { title: { text: 'PC1' }, gridcolor: '#1e293b' },
                      yaxis: { title: { text: 'PC2' }, gridcolor: '#1e293b' },
                    }}
                    useResizeHandler
                    style={{ width: '100%', height: '100%' }}
                    config={{ displayModeBar: false, responsive: true }}
                  />
                </ModuleErrorBoundary>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Grad-CAM Visual Explanations ({gradcams.length})
              </h3>
              {gradcams.map((g) => (
                <div key={g.run_key} className="flex items-center gap-3 p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs">
                  <img src={g.overlay_data_uri} alt="Grad-CAM" className="w-20 h-20 rounded object-cover border border-slate-700" />
                  <div>
                    <div className="font-semibold text-slate-100">{g.architecture}</div>
                    <div className="text-slate-300">True: {g.true_class} · Pred: {g.predicted_class}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="glass-panel rounded-xl p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                Conformal 90% Uncertainty Intervals ({uncertainty.length})
              </h3>
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">Model</th>
                    <th className="py-1.5 pr-3">Horizon</th>
                    <th className="py-1.5 pr-3">± Half-Width</th>
                    <th className="py-1.5">Test Coverage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {uncertainty.map((u) => (
                    <tr key={u.run_key}>
                      <td className="py-1.5 pr-3 text-slate-200">{u.architecture}</td>
                      <td className="py-1.5 pr-3 font-mono text-cyan-300">{u.horizon || '—'}</td>
                      <td className="py-1.5 pr-3 font-mono text-slate-300">±{u.interval_half_width}</td>
                      <td className="py-1.5 font-mono text-emerald-300">
                        {(u.empirical_test_coverage * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {data?.atmospheric_xai?.status === 'completed' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="glass-panel rounded-xl p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-cyan-300 mb-2">
                  Permutation Feature Importance ({data.atmospheric_xai.model})
                </h3>
                <div className="space-y-1.5">
                  {(data.atmospheric_xai.permutation_importance || []).map((item: any) => (
                    <div key={item.feature} className="flex justify-between p-2 rounded bg-slate-900/70 border border-slate-800">
                      <span className="font-mono text-slate-200">{item.feature}</span>
                      <span className="font-mono text-cyan-300">+{item.importance_mae_increase} MAE</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel rounded-xl p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-violet-300 mb-2">
                  Mean-Imputation Feature Ablation (Baseline MAE: {data.atmospheric_xai.baseline_mae})
                </h3>
                <div className="space-y-1.5">
                  {(data.atmospheric_xai.feature_ablation || []).map((item: any) => (
                    <div key={item.ablated_feature} className="flex justify-between p-2 rounded bg-slate-900/70 border border-slate-800">
                      <span className="font-mono text-slate-200">{item.ablated_feature}</span>
                      <span className="font-mono text-amber-300">+{item.delta_mae} MAE (→ {item.ablated_mae})</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
