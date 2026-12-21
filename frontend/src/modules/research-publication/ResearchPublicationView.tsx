import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, Download, FileText, Printer } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const ResearchPublicationView: React.FC = () => {
  const [experiments, setExperiments] = useState<any[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [pubDetail, setPubDetail] = useState<Record<string, any> | null>(null);
  const [atmoVal, setAtmoVal] = useState<Record<string, any> | null>(null);
  const [anomVal, setAnomVal] = useState<Record<string, any> | null>(null);
  const [vitVal, setVitVal] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    Promise.all([
      astrascopeApi.getWorkbenchOverviewV7(),
      astrascopeApi.getAtmosphericValidationV8(),
      astrascopeApi.getAnomalyValidationV8(),
      astrascopeApi.getPlanetaryVitValidationV8(),
    ])
      .then(([wb, atmo, anom, vit]) => {
        const list = wb.experiments || [];
        setExperiments(list);
        if (list.length > 0) setSelectedKey(list[0].run_key);
        setAtmoVal(atmo);
        setAnomVal(anom);
        setVitVal(vit);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    astrascopeApi.getPublicationExperimentV8(selectedKey).then(setPubDetail).catch(() => setPubDetail(null));
  }, [selectedKey]);

  const exp = pubDetail?.experiment;
  const metrics = exp
    ? Object.entries(exp.metrics || {}).filter(
        ([k]) => !['confusion_matrix', 'per_class', 'class_names'].includes(k)
      )
    : [];
  const history: any[] = exp?.artifacts?.training_history || [];

  return (
    <div className="space-y-6" data-testid="research-publication-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-cyan-400" />
            Scientific Research Publication Studio
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable experiment manifest inspection, multi-seed &amp; robustness validation tables, and CSV / JSON / Markdown / PDF export.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedKey && (
            <>
              <a
                href={astrascopeApi.getPublicationExportUrlV8(selectedKey, 'csv')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
              >
                <Download className="w-3.5 h-3.5" /> CSV Metrics
              </a>
              <a
                href={astrascopeApi.getPublicationExportUrlV8(selectedKey, 'json')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
              >
                <Download className="w-3.5 h-3.5" /> JSON Manifest
              </a>
              <a
                href={astrascopeApi.getPublicationExportUrlV8(selectedKey, 'markdown')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                <Download className="w-3.5 h-3.5" /> Markdown Report
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Experiment Selector & Manifest */}
      <div className="glass-panel rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Select Stored Experiment Run
          </label>
          <select
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 max-w-md"
          >
            {experiments.map((e) => (
              <option key={e.run_key} value={e.run_key}>
                {e.name} ({e.domain})
              </option>
            ))}
          </select>
        </div>

        {exp && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            <div className="lg:col-span-6 space-y-2">
              <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1">
                <div className="font-semibold text-white">{exp.name}</div>
                <div>Architecture: <span className="font-mono text-cyan-300">{exp.architecture}</span></div>
                <div>Dataset: <span className="font-mono text-slate-200">{exp.dataset_slug} ({exp.dataset_version})</span></div>
                <div>Eval Split Hash: <span className="font-mono text-violet-300">{exp.eval_sample_hash || 'unspecified'}</span></div>
                <div className="flex items-center gap-1.5">
                  Checkpoint SHA-256:{' '}
                  {pubDetail?.checkpoint_verified ? (
                    <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {String(exp.checkpoint_sha256 || '').slice(0, 14)}...
                    </span>
                  ) : (
                    <span className="font-mono text-slate-400">No file checkpoint</span>
                  )}
                </div>
                <div className="text-[11px] text-amber-200/90 pt-1">
                  Limitations: {exp.known_limitations || 'Standard dataset split scope applies.'}
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">Measured Metric</th>
                    <th className="py-1.5">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {metrics.map(([k, v]) => (
                    <tr key={k}>
                      <td className="py-1.5 pr-3 font-mono text-slate-300">{k}</td>
                      <td className="py-1.5 font-mono text-cyan-300">{String(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
                Training Curve (Stored History)
              </div>
              {history.length > 0 ? (
                <div className="h-56">
                  <ModuleErrorBoundary moduleName="Publication Curve">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="epoch" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                        {history[0]?.train_loss !== undefined && <Line dataKey="train_loss" stroke="#22d3ee" name="Train Loss" />}
                        {history[0]?.val_loss !== undefined && <Line dataKey="val_loss" stroke="#a78bfa" name="Val Loss" />}
                        {history[0]?.train_mse !== undefined && <Line dataKey="train_mse" stroke="#22d3ee" name="Train MSE" />}
                      </LineChart>
                    </ResponsiveContainer>
                  </ModuleErrorBoundary>
                </div>
              ) : metrics.length > 0 ? (
                <div className="h-56">
                  <ModuleErrorBoundary moduleName="Publication Metrics Chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={metrics
                          .filter(([, v]) => typeof v === 'number')
                          .slice(0, 6)
                          .map(([k, v]) => ({ metric: k, value: Number(v) }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="metric" stroke="#94a3b8" fontSize={10} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                        <Bar dataKey="value" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ModuleErrorBoundary>
                </div>
              ) : (
                <div className="p-6 rounded-lg bg-slate-900/50 border border-slate-800 text-slate-400 text-center">
                  No numeric metrics available for this run.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Phase 8 Multi-Seed, Robustness & Controlled ViT Validation Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {atmoVal && (
          <div className="glass-panel rounded-xl p-4 space-y-2">
            <div className="font-semibold uppercase tracking-wider text-cyan-300">
              Phase 8 Multi-Seed Leak-Free Atmospheric Validation
            </div>
            <div className="text-[11px] text-amber-200">{atmoVal.leakage_audit_note}</div>
            <table className="w-full text-left">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5 pr-2">Architecture</th>
                  <th className="py-1.5 pr-2">Seeds</th>
                  <th className="py-1.5 pr-2">MAE (Mean ± Std)</th>
                  <th className="py-1.5">R² Mean</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(atmoVal.multi_seed_summary || []).map((m: any) => (
                  <tr key={m.architecture}>
                    <td className="py-1.5 pr-2 text-slate-200">{m.architecture}</td>
                    <td className="py-1.5 pr-2 font-mono text-slate-300">{m.seed_count}</td>
                    <td className="py-1.5 pr-2 font-mono text-cyan-300">{m.mae_mean} ± {m.mae_std}</td>
                    <td className="py-1.5 font-mono text-emerald-300">{m.r2_mean}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {vitVal && (
          <div className="glass-panel rounded-xl p-4 space-y-2">
            <div className="font-semibold uppercase tracking-wider text-violet-300">
              Controlled PlanetaryPatchTransformer Progression (Same 300-Sample Eval Split)
            </div>
            <table className="w-full text-left">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5 pr-2">Epochs / Train N</th>
                  <th className="py-1.5 pr-2">Accuracy</th>
                  <th className="py-1.5 pr-2">Macro F1</th>
                  <th className="py-1.5">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(vitVal.runs || []).map((r: any) => (
                  <tr key={r.run_key}>
                    <td className="py-1.5 pr-2 font-mono text-slate-200">
                      {r.hyperparameters?.epochs} ep / {r.hyperparameters?.max_train} train
                    </td>
                    <td className="py-1.5 pr-2 font-mono text-cyan-300">{((r.accuracy || 0) * 100).toFixed(2)}%</td>
                    <td className="py-1.5 pr-2 font-mono text-violet-300">{((r.f1_macro || 0) * 100).toFixed(2)}%</td>
                    <td className="py-1.5 font-mono text-slate-400">{r.duration_seconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {anomVal?.status === 'completed' && (
        <div className="glass-panel rounded-xl p-4 text-xs">
          <div className="font-semibold uppercase tracking-wider text-amber-300 mb-2">
            Labeled CO(GT) Spike Threshold Sweep ({anomVal.ground_truth_definition} · {anomVal.positive_spikes} spikes)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(anomVal.threshold_sweep || []).map((s: any) => (
              <div key={s.contamination} className="p-2.5 rounded bg-slate-900/70 border border-slate-800 space-y-0.5 font-mono">
                <div className="text-amber-200">Contamination: {(s.contamination * 100).toFixed(0)}%</div>
                <div>P={s.precision} · R={s.recall} · F1={s.f1}</div>
                <div className="text-cyan-300">PR-AUC={s.pr_auc} · FPR={s.fpr}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
