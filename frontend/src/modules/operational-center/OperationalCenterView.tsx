import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Play, RefreshCw } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const OperationalCenterView: React.FC = () => {
  const [ops, setOps] = useState<Record<string, any> | null>(null);
  const [audit, setAudit] = useState<Record<string, any> | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = () => {
    Promise.all([astrascopeApi.getOperationsOverviewV9(), astrascopeApi.getDatasetsAuditV9()])
      .then(([o, a]) => {
        setOps(o);
        setAudit(a);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunSchedule = async (sourceId: string) => {
    setStatusMsg(`Running live acquisition for ${sourceId}...`);
    try {
      const res = await astrascopeApi.runScheduleV9(sourceId);
      setStatusMsg(`${sourceId}: ${res.status} (${res.provenance_mode || res.error})`);
      load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Acquisition failed');
    }
  };

  const handleRunInference = async (domain: 'atmospheric' | 'planetary') => {
    setStatusMsg(`Running verified ${domain} model inference...`);
    try {
      const res = await astrascopeApi.runInferenceV9(domain);
      setStatusMsg(`Inference ${res.inference_uid} completed in ${res.latency_ms} ms`);
      load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Inference failed');
    }
  };

  const handleReviewEvent = async (eventUid: string, reviewStatus: 'acknowledged' | 'false_positive' | 'confirmed') => {
    await astrascopeApi.reviewEventV9(eventUid, reviewStatus);
    load();
  };

  const schedules: any[] = ops?.schedules || [];
  const inferences: any[] = ops?.recent_inferences || [];
  const events: any[] = ops?.events || [];

  return (
    <div className="space-y-6" data-testid="operational-center-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            Operational Intelligence Center
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live scientific provider schedules, automated model inference logs, candidate event review, and dataset gap audit.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleRunInference('atmospheric')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Play className="w-3.5 h-3.5" /> Run Atmospheric Inference
          </button>
          <button
            type="button"
            onClick={() => handleRunInference('planetary')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200"
          >
            <Play className="w-3.5 h-3.5" /> Run Planetary Inference
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {statusMsg && <div className="glass-panel rounded-xl p-3 text-xs font-mono text-cyan-200">{statusMsg}</div>}

      {ops && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Scheduled Providers</div>
            <div className="text-lg font-bold text-white mt-0.5">{schedules.length}</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Persisted Inferences</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">{ops.inference_count}</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Candidate Events</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">{ops.event_count}</div>
          </div>
          <div className="glass-panel rounded-xl p-3.5">
            <div className="text-slate-400">Provenance Storage</div>
            <div className="text-lg font-bold text-violet-300 mt-0.5">
              {((ops.total_storage_bytes || 0) / 1024).toFixed(1)} KB
            </div>
          </div>
        </div>
      )}

      {/* Scheduled Acquisitions */}
      <div className="glass-panel rounded-xl p-4 overflow-x-auto text-xs">
        <div className="font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          Scheduled &amp; Live Data Acquisitions
        </div>
        <table className="w-full text-left">
          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Provider</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Provenance Mode</th>
              <th className="py-2 pr-3">Items Acquired</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {schedules.map((s) => (
              <tr key={s.schedule_uid}>
                <td className="py-2 pr-3 font-mono text-slate-100">{s.source_id}</td>
                <td className="py-2 pr-3 font-mono text-cyan-300">{s.status}</td>
                <td className="py-2 pr-3 text-slate-300">{s.provenance_mode}</td>
                <td className="py-2 pr-3 font-mono text-slate-200">{s.items_acquired}</td>
                <td className="py-2">
                  <button
                    type="button"
                    onClick={() => handleRunSchedule(s.source_id)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200"
                  >
                    Run Now
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Scientific Events & Review */}
      <div className="glass-panel rounded-xl p-4 overflow-x-auto text-xs">
        <div className="font-semibold uppercase tracking-wider text-amber-300 mb-3">
          Scientific Event Candidates &amp; Human Review
        </div>
        {events.length === 0 ? (
          <div className="text-slate-400">No candidate events triggered yet. Run atmospheric inference above.</div>
        ) : (
          <table className="w-full text-left">
            <thead className="text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Event ID</th>
                <th className="py-2 pr-3">Type / Dataset</th>
                <th className="py-2 pr-3">Anomaly Score</th>
                <th className="py-2 pr-3">Review Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {events.map((e) => (
                <tr key={e.event_uid}>
                  <td className="py-2 pr-3 font-mono text-slate-200">{e.event_uid}</td>
                  <td className="py-2 pr-3">
                    <div className="text-slate-100">{e.event_type}</div>
                    <div className="text-[10px] text-slate-400">{e.source_dataset}</div>
                  </td>
                  <td className="py-2 pr-3 font-mono text-amber-300">{e.anomaly_score}</td>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{e.review_status}</td>
                  <td className="py-2 flex gap-1.5">
                    <button type="button" onClick={() => handleReviewEvent(e.event_uid, 'acknowledged')} className="px-2 py-0.5 rounded bg-slate-800 text-cyan-200 text-[11px]">Ack</button>
                    <button type="button" onClick={() => handleReviewEvent(e.event_uid, 'confirmed')} className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[11px]">Confirm</button>
                    <button type="button" onClick={() => handleReviewEvent(e.event_uid, 'false_positive')} className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[11px]">False Pos</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Persisted Inference & Dataset Gap Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="glass-panel rounded-xl p-4 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-violet-300">Recent Automated Inferences</div>
          {inferences.slice(0, 5).map((inf) => (
            <div key={inf.inference_uid} className="p-2.5 rounded bg-slate-900/70 border border-slate-800 flex justify-between">
              <div>
                <div className="font-medium text-slate-100">{inf.architecture} ({inf.domain})</div>
                <div className="text-[10px] font-mono text-slate-400">SHA: {String(inf.checkpoint_sha256 || '').slice(0, 12)}...</div>
              </div>
              <div className="font-mono text-cyan-300">{inf.latency_ms} ms</div>
            </div>
          ))}
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Manual Dataset Acquisition Required
          </div>
          {(audit?.manual_acquisition_required || []).map((m: any) => (
            <div key={m.dataset} className="p-2.5 rounded bg-slate-900/70 border border-amber-500/30 space-y-1">
              <div className="font-medium text-amber-200">{m.dataset} ({m.approximate_size})</div>
              <div className="text-[10px] font-mono text-slate-300">Dest: {m.destination_folder}</div>
              <div className="text-[10px] text-slate-400">URL: {m.official_url}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
