import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FlaskConical, Play } from 'lucide-react';
import { astrascopeApi, type ExperimentRunV2 } from '../../services/api';
import type { DomainId } from '../../types/platform';

export const AILabView: React.FC = () => {
  const [domain, setDomain] = useState<DomainId>('planetary');
  const [runs, setRuns] = useState<ExperimentRunV2[]>([]);
  const [selectedRunKey, setSelectedRunKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExperimentRunV2 | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);

  const loadRuns = async (dom: DomainId) => {
    const list = await astrascopeApi.getExperimentsV2(dom);
    setRuns(list);
    if (list.length > 0) {
      setSelectedRunKey(list[0].run_key);
    } else {
      setSelectedRunKey(null);
      setDetail(null);
    }
  };

  useEffect(() => {
    loadRuns(domain).catch(() => setRuns([]));
  }, [domain]);

  useEffect(() => {
    if (!selectedRunKey) return;
    astrascopeApi
      .getExperimentDetailV2(selectedRunKey)
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [selectedRunKey]);

  const launchSmokeTrain = async (arch: string) => {
    setJobStatus(`Starting ${domain}/${arch} training job...`);
    try {
      const job = await astrascopeApi.startTrainJobV2({
        domain,
        architecture: arch,
        epochs: 2,
        max_train: 1000,
        max_eval: 300,
      });
      setJobStatus(`Job ${job.job_id}: ${job.status}`);
      const timer = setInterval(async () => {
        const st = await astrascopeApi.getTrainJobStatusV2(job.job_id);
        setJobStatus(`Job ${st.job_id}: ${st.status}${st.run_key ? ` (${st.run_key})` : ''}`);
        if (st.status === 'completed' || st.status === 'failed' || st.status === 'blocked') {
          clearInterval(timer);
          await loadRuns(domain);
        }
      }, 2000);
    } catch (err) {
      setJobStatus(err instanceof Error ? err.message : 'Failed to start job');
    }
  };

  const comparisonData = runs.map((r) => ({
    name: r.architecture.replace(' (ImageNet Pretrained)', '').replace(' Baseline (From Scratch)', ''),
    accuracy: r.metrics.accuracy ? Number((r.metrics.accuracy * 100).toFixed(2)) : undefined,
    f1_macro: r.metrics.f1_macro ? Number((r.metrics.f1_macro * 100).toFixed(2)) : undefined,
    rmse: r.metrics.rmse,
    r2: r.metrics.r2,
  }));

  const lossCurve = detail?.artifacts?.loss_curve;
  const lossData = lossCurve
    ? (lossCurve.train_loss || lossCurve.train_mse || []).map((v: number, idx: number) => ({
        epoch: idx + 1,
        train: v,
        val: (lossCurve.val_loss || lossCurve.val_mse || [])[idx],
      }))
    : [];

  const featureImp = detail?.artifacts?.feature_importance
    ? Object.entries(detail.artifacts.feature_importance as Record<string, number>).map(([feature, gain]) => ({
        feature,
        gain,
      }))
    : [];

  const seriesSample = detail?.artifacts?.actual_vs_predicted || [];
  const perClass = detail?.metrics?.per_class || [];
  const confusionMatrix: number[][] = detail?.metrics?.confusion_matrix || [];
  const classNames: string[] = detail?.metrics?.class_names || [];
  const gradcam = detail?.artifacts?.gradcam_sample;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-violet-400" />
            Scientific AI Research Laboratory
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real model training runs, evaluation metrics, loss curves, confusion matrices, feature importance, and Grad-CAM explanations.
          </p>
        </div>

        <div className="flex gap-2">
          {(['cosmic', 'planetary', 'atmospheric'] as DomainId[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium capitalize transition ${
                domain === d
                  ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Launch Quick Background Training Job */}
      <div className="glass-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-300">
          Run new background experiment in <span className="font-semibold capitalize text-cyan-300">{domain}</span>:
          {jobStatus && <span className="ml-3 font-mono text-amber-300">{jobStatus}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {domain === 'atmospheric' ? (
            <>
              <button
                type="button"
                onClick={() => launchSmokeTrain('xgboost')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
              >
                <Play className="w-3.5 h-3.5" /> Train XGBoost
              </button>
              <button
                type="button"
                onClick={() => launchSmokeTrain('lstm')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
              >
                <Play className="w-3.5 h-3.5" /> Train LSTM
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => launchSmokeTrain('cnn')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
              >
                <Play className="w-3.5 h-3.5" /> Train CNN
              </button>
              <button
                type="button"
                onClick={() => launchSmokeTrain('resnet18')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
              >
                <Play className="w-3.5 h-3.5" /> Train ResNet-18
              </button>
            </>
          )}
        </div>
      </div>

      {runs.length === 0 ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-300">
          No completed experiments recorded yet for <span className="capitalize font-semibold">{domain}</span>.
          {domain === 'cosmic' && (
            <p className="mt-2 text-amber-200">
              Galaxy10 DECaLS (`Galaxy10_DECals.h5`, 2.7 GB) requires manual placement in{' '}
              <code>data/raw/cosmic/galaxy10_decals/</code> before cosmic training can run.
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Experiment History & Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 glass-panel rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                Completed Experiment History ({runs.length})
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {runs.map((r) => (
                  <button
                    key={r.run_key}
                    type="button"
                    onClick={() => setSelectedRunKey(r.run_key)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition ${
                      selectedRunKey === r.run_key
                        ? 'bg-cyan-500/15 border-cyan-400/60'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex justify-between font-medium text-slate-100">
                      <span>{r.architecture}</span>
                      <span className="font-mono text-cyan-300">{r.duration_seconds}s</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      {r.metrics.accuracy !== undefined
                        ? `Acc: ${(r.metrics.accuracy * 100).toFixed(2)}% · F1: ${(r.metrics.f1_macro * 100).toFixed(2)}%`
                        : `MAE: ${r.metrics.mae} · RMSE: ${r.metrics.rmse} · R²: ${r.metrics.r2}`}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 glass-panel rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
                Model Comparison ({domain})
              </h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                    />
                    <Legend />
                    {domain === 'atmospheric' ? (
                      <>
                        <Bar dataKey="rmse" fill="#22d3ee" name="RMSE" />
                        <Bar dataKey="r2" fill="#a855f7" name="R²" />
                      </>
                    ) : (
                      <>
                        <Bar dataKey="accuracy" fill="#22d3ee" name="Accuracy (%)" />
                        <Bar dataKey="f1_macro" fill="#a855f7" name="Macro F1 (%)" />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {lossData.length > 0 && (
                  <div className="lg:col-span-6 glass-panel rounded-xl p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                      Training &amp; Validation Loss Curve
                    </h3>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={lossData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="epoch" stroke="#94a3b8" fontSize={11} />
                          <YAxis stroke="#94a3b8" fontSize={11} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                          />
                          <Legend />
                          <Line type="monotone" dataKey="train" stroke="#22d3ee" name="Train Loss" strokeWidth={2} />
                          <Line type="monotone" dataKey="val" stroke="#a855f7" name="Val Loss" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {featureImp.length > 0 && (
                  <div className="lg:col-span-6 glass-panel rounded-xl p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-3">
                      Feature Importance (Normalized Gain)
                    </h3>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={featureImp} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis type="number" stroke="#94a3b8" fontSize={10} />
                          <YAxis type="category" dataKey="feature" stroke="#94a3b8" fontSize={10} width={115} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                          />
                          <Bar dataKey="gain" fill="#10b981" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {gradcam && (
                  <div className="lg:col-span-6 glass-panel rounded-xl p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
                      Grad-CAM Visual Explanation
                    </h3>
                    <div className="flex items-center gap-4">
                      <img
                        src={gradcam.overlay_data_uri}
                        alt="Grad-CAM Overlay"
                        className="w-32 h-32 rounded-lg border border-slate-700 object-cover"
                      />
                      <div className="text-xs space-y-1">
                        <div>True Class: <span className="text-slate-100 font-medium">{gradcam.true_class}</span></div>
                        <div>Predicted: <span className="text-cyan-300 font-medium">{gradcam.predicted_class}</span></div>
                        <div className="text-[11px] text-slate-400">Checkpoint: {detail.checkpoint_path}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {seriesSample.length > 0 && (
                <div className="glass-panel rounded-xl p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-3">
                    Actual vs. Predicted Forecast (Chronological Held-Out Test Split)
                  </h3>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={seriesSample}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="timestamp" stroke="#94a3b8" fontSize={10} tick={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                        />
                        <Legend />
                        <Line type="monotone" dataKey="actual" stroke="#22d3ee" dot={false} name="Actual CO(GT)" strokeWidth={2} />
                        <Line type="monotone" dataKey="predicted" stroke="#f59e0b" dot={false} name="Predicted" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {perClass.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-6 glass-panel rounded-xl p-4 overflow-x-auto">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
                      Per-Class Evaluation
                    </h3>
                    <table className="w-full text-left text-xs">
                      <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-1.5 pr-3">Class</th>
                          <th className="py-1.5 pr-3">Precision</th>
                          <th className="py-1.5 pr-3">Recall</th>
                          <th className="py-1.5 pr-3">F1</th>
                          <th className="py-1.5">Support</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {perClass.map((row: any) => (
                          <tr key={row.class_name}>
                            <td className="py-1.5 pr-3 text-slate-200">{row.class_name}</td>
                            <td className="py-1.5 pr-3 font-mono text-cyan-300">{row.precision}</td>
                            <td className="py-1.5 pr-3 font-mono text-slate-300">{row.recall}</td>
                            <td className="py-1.5 pr-3 font-mono text-violet-300">{row.f1}</td>
                            <td className="py-1.5 font-mono text-slate-400">{row.support}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {confusionMatrix.length > 0 && (
                    <div className="lg:col-span-6 glass-panel rounded-xl p-4 overflow-x-auto">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
                        Confusion Matrix
                      </h3>
                      <table className="text-[10px] font-mono border-collapse">
                        <thead>
                          <tr>
                            <th className="p-1 text-slate-500">T\P</th>
                            {classNames.map((c) => (
                              <th key={c} className="p-1 text-slate-400" title={c}>
                                {c.slice(0, 4)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {confusionMatrix.map((row, rIdx) => (
                            <tr key={classNames[rIdx] || rIdx}>
                              <td className="p-1 text-slate-400 font-semibold" title={classNames[rIdx]}>
                                {(classNames[rIdx] || String(rIdx)).slice(0, 4)}
                              </td>
                              {row.map((val, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`p-1 text-center rounded ${
                                    rIdx === cIdx
                                      ? 'bg-cyan-500/25 text-cyan-200 font-bold'
                                      : val > 0
                                        ? 'bg-slate-800/80 text-slate-300'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  {val}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
