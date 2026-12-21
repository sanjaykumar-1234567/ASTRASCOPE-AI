import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, FlaskConical, RefreshCw } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const ModelWorkbenchView: React.FC = () => {
  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = () => {
    astrascopeApi.getWorkbenchOverviewV7().then(setOverview).catch(() => setOverview(null));
  };

  useEffect(() => {
    load();
  }, []);

  const handlePromote = async (runKey: string, stage: 'candidate' | 'staging' | 'production' | 'archived') => {
    setStatusMsg(`Promoting ${runKey} to ${stage}...`);
    try {
      await astrascopeApi.promoteModelV7({ run_key: runKey, stage });
      setStatusMsg(`Updated ${runKey} -> ${stage}`);
      load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Promotion failed');
    }
  };

  const hw = overview?.hardware;
  const experiments: any[] = overview?.experiments || [];
  const jobs: any[] = overview?.training_jobs || [];

  return (
    <div className="space-y-6" data-testid="model-workbench-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-cyan-400" />
            Scientific Model Research Workbench
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Central ML/DL model registry, SHA-256 checkpoint verification, background training job queue, and promotion lifecycle.
          </p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Registry
        </button>
      </div>

      {statusMsg && <div className="glass-panel rounded-xl p-3 text-xs font-mono text-cyan-200">{statusMsg}</div>}

      {hw && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400 flex items-center gap-1"><Cpu className="w-3.5 h-3.5 text-cyan-400" /> Compute Device</div>
            <div className="text-base font-bold text-white mt-0.5 font-mono">{hw.device.toUpperCase()} ({hw.cpu_count} CPUs)</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">PyTorch Runtime</div>
            <div className="text-base font-bold text-cyan-300 mt-0.5 font-mono">{hw.torch_version}</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Registered Experiments</div>
            <div className="text-base font-bold text-violet-300 mt-0.5">{overview?.total_experiments}</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Training Jobs Logged</div>
            <div className="text-base font-bold text-emerald-300 mt-0.5">{jobs.length}</div>
          </div>
        </div>
      )}

      <div className="glass-panel rounded-xl p-4 overflow-x-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          Model Registry &amp; Checkpoint Integrity
        </div>
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Experiment / Architecture</th>
              <th className="py-2 pr-3">Domain</th>
              <th className="py-2 pr-3">SHA-256 Verified</th>
              <th className="py-2 pr-3">Duration</th>
              <th className="py-2">Promotion Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {experiments.map((e) => (
              <tr key={e.run_key}>
                <td className="py-2 pr-3">
                  <div className="font-medium text-slate-100">{e.name}</div>
                  <div className="text-[10px] font-mono text-slate-400">{e.architecture}</div>
                </td>
                <td className="py-2 pr-3 font-mono text-slate-300">{e.domain}</td>
                <td className="py-2 pr-3 font-mono">
                  {e.checkpoint_verified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {String(e.checkpoint_sha256 || '').slice(0, 10)}...
                    </span>
                  ) : (
                    <span className="text-slate-400">No file checkpoint</span>
                  )}
                </td>
                <td className="py-2 pr-3 font-mono text-slate-300">{e.duration_seconds}s</td>
                <td className="py-2">
                  <select
                    value={e.promotion_stage}
                    onChange={(ev) => handlePromote(e.run_key, ev.target.value as any)}
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 text-[11px]"
                  >
                    <option value="candidate">candidate</option>
                    <option value="staging">staging</option>
                    <option value="production">production</option>
                    <option value="archived">archived</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
