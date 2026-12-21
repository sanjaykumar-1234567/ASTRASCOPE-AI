import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Globe2, Play, RefreshCw } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const GeospatialDeepLearningView: React.FC = () => {
  const [summary, setSummary] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [trainMsg, setTrainMsg] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    astrascopeApi
      .getGeospatialSummaryV7()
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleTrainViT = async () => {
    setTrainMsg('Queuing PlanetaryPatchTransformer (ViT) training job...');
    try {
      const res = await astrascopeApi.startTrainingJobV7({
        task_name: 'planetary_vit',
        epochs: 2,
        max_train: 800,
        max_eval: 300,
        seed: 42,
      });
      setTrainMsg(`Job ${res.job_uid}: ${res.status}${res.deduplicated ? ' (already running)' : ''}`);
    } catch (err) {
      setTrainMsg(err instanceof Error ? err.message : 'Failed to start job');
    }
  };

  const runs: any[] = summary?.classification_comparison?.runs || [];
  const seg = summary?.segmentation_readiness;
  const chartData = runs.map((r) => ({
    name: r.architecture,
    accuracy: Number(((r.metrics?.accuracy || 0) * 100).toFixed(2)),
    f1_macro: Number(((r.metrics?.f1_macro || 0) * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6" data-testid="geospatial-dl-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-cyan-400" />
            Geospatial Deep Learning Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            EuroSAT patch classification (CNN, ResNet-18, XGBoost, Patch-ViT) &amp; U-Net / ResNet-UNet segmentation readiness.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleTrainViT}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Play className="w-3.5 h-3.5" /> Train Patch-ViT
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {trainMsg && <div className="glass-panel rounded-xl p-3 text-xs font-mono text-cyan-200">{trainMsg}</div>}

      {seg && !seg.ready && (
        <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 text-xs flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-amber-200">
            <span className="font-semibold">Segmentation Readiness: {seg.status}</span> — EuroSAT classification labels are never substituted as pixel masks. Provide pixel-labeled GeoTIFF/PNG masks in <span className="font-mono">{seg.expected_masks_dir}</span> to train PlanetaryUNet / ResNetSegmentationEncoder.
          </div>
        </div>
      )}

      {summary?.classification_comparison?.warning && (
        <div className="glass-panel rounded-xl p-3 text-xs text-amber-300 border-amber-500/30">
          {summary.classification_comparison.warning}
        </div>
      )}

      {!loading && summary && (
        <>
          <div className="glass-panel rounded-xl p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
              EuroSAT RGB Model Comparison (Accuracy &amp; Macro F1 %)
            </div>
            <div className="h-60">
              <ModuleErrorBoundary moduleName="Geospatial DL Comparison Chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                    <Bar dataKey="accuracy" name="Accuracy (%)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="f1_macro" name="Macro F1 (%)" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ModuleErrorBoundary>
            </div>
          </div>

          <div className="glass-panel rounded-xl p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Architecture</th>
                  <th className="py-2 pr-3">Eval Hash</th>
                  <th className="py-2 pr-3">Accuracy</th>
                  <th className="py-2 pr-3">Macro F1</th>
                  <th className="py-2">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {runs.map((r) => (
                  <tr key={r.run_key}>
                    <td className="py-2 pr-3 font-medium text-slate-100">{r.architecture}</td>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{r.eval_sample_hash || 'unspecified'}</td>
                    <td className="py-2 pr-3 font-mono text-emerald-300">{((r.metrics?.accuracy || 0) * 100).toFixed(2)}%</td>
                    <td className="py-2 pr-3 font-mono text-violet-300">{((r.metrics?.f1_macro || 0) * 100).toFixed(2)}%</td>
                    <td className="py-2 font-mono text-slate-300">{r.duration_seconds}s</td>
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
