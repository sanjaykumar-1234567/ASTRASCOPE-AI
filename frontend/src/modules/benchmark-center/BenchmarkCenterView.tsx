import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import { astrascopeApi } from '../../services/api';
import type { DomainId } from '../../types/platform';

export const BenchmarkCenterView: React.FC = () => {
  const [domain, setDomain] = useState<string>('all');
  const [data, setData] = useState<{
    count: number;
    is_controlled_benchmark: boolean;
    comparability_warnings: string[];
    items: any[];
  } | null>(null);
  const [verifyResult, setVerifyResult] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    astrascopeApi
      .getBenchmarkComparisonV3(domain === 'all' ? undefined : (domain as DomainId))
      .then((res) => setData(res))
      .catch((err) => {
        setData(null);
        setError(err instanceof Error ? err.message : 'Failed to load benchmark comparison');
      })
      .finally(() => setLoading(false));
  }, [domain]);

  const verifyCheckpoint = async (runKey: string) => {
    try {
      const res = await astrascopeApi.verifyCheckpointV3(runKey);
      setVerifyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkpoint verification failed');
    }
  };

  const exportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrascope_benchmark_${domain}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Unified Scientific Benchmark &amp; Reproducibility Center
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Controlled vs. uncontrolled comparison auditing, dataset/eval-sample lineage, reproducibility completeness scores, and SHA-256 checkpoint verification.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {['all', 'cosmic', 'planetary', 'atmospheric'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`px-3 py-1.5 rounded-lg border text-xs capitalize transition ${
                domain === d
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {loading && (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">
          Loading benchmark comparison...
        </div>
      )}

      {!loading && error && (
        <div className="glass-panel rounded-xl p-4 border border-rose-500/40 bg-rose-950/20 text-xs text-rose-200">
          {error}
        </div>
      )}

      {!loading && data && (
        <>
          <div
            className={`glass-panel rounded-xl p-4 border text-xs ${
              data.is_controlled_benchmark
                ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold mb-1">
              {data.is_controlled_benchmark ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Controlled Benchmark Verified (Identical Dataset &amp; Eval Sample Hash)
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Uncontrolled Comparison Warning ({(data.comparability_warnings ?? []).length} issue(s))
                </>
              )}
            </div>
            {(data.comparability_warnings ?? []).length > 0 && (
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {(data.comparability_warnings ?? []).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>

          {verifyResult && (
            <div className="glass-panel rounded-xl p-4 text-xs flex flex-wrap items-center justify-between gap-2 border-cyan-500/40">
              <div>
                Checkpoint Check for <span className="font-mono text-cyan-300">{verifyResult.run_key}</span>:{' '}
                {verifyResult.checksum_verified ? (
                  <span className="text-emerald-400 font-semibold">SHA-256 Verified</span>
                ) : (
                  <span className="text-amber-300 font-semibold">
                    {verifyResult.checkpoint_exists ? 'Legacy run (no recorded SHA-256)' : 'No checkpoint file'}
                  </span>
                )}
              </div>
              {verifyResult.actual_sha256 && (
                <span className="font-mono text-[10px] text-slate-400">SHA256: {verifyResult.actual_sha256}</span>
              )}
            </div>
          )}

          <div className="glass-panel rounded-xl p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Architecture</th>
                  <th className="py-2 pr-3">Domain</th>
                  <th className="py-2 pr-3">Horizon</th>
                  <th className="py-2 pr-3">Key Metrics</th>
                  <th className="py-2 pr-3">Eval Hash</th>
                  <th className="py-2 pr-3">Repro Score</th>
                  <th className="py-2">Checkpoint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(data.items ?? []).map((row) => (
                  <tr key={row.run_key}>
                    <td className="py-2 pr-3 font-medium text-slate-100">{row.architecture}</td>
                    <td className="py-2 pr-3 capitalize text-cyan-300">{row.domain}</td>
                    <td className="py-2 pr-3 font-mono text-slate-300">{row.forecast_horizon || '—'}</td>
                    <td className="py-2 pr-3 font-mono text-slate-200">
                      {row.accuracy !== undefined
                        ? `Acc ${(row.accuracy * 100).toFixed(1)}% · F1 ${(row.f1_macro * 100).toFixed(1)}%`
                        : `MAE ${row.mae} · RMSE ${row.rmse} · R² ${row.r2}`}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                      {row.eval_sample_hash || 'legacy'}
                    </td>
                    <td className="py-2 pr-3 font-mono text-emerald-300">{row.reproducibility_score}%</td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => verifyCheckpoint(row.run_key)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                      >
                        Verify SHA-256
                      </button>
                    </td>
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
