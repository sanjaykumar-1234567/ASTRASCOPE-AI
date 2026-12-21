import React, { useEffect, useState } from 'react';
import { AlertTriangle, Network } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const CrossDomainView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    astrascopeApi
      .getCrossDomainGraphV4()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load knowledge graph'))
      .finally(() => setLoading(false));
  }, []);

  const nodes: any[] = data?.graph?.nodes || [];
  const edges: any[] = data?.graph?.edges || [];
  const events: any[] = data?.events || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Network className="w-5 h-5 text-cyan-400" />
          Cross-Domain Scientific Intelligence &amp; Knowledge Graph
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Provenance-aware event correlation across Cosmic, Planetary, and Atmospheric domains.
        </p>
      </div>

      {loading && <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Building cross-domain graph...</div>}
      {!loading && error && <div className="glass-panel rounded-xl p-4 text-xs text-rose-300">{error}</div>}

      {!loading && data && (
        <>
          <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 text-xs flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-amber-200">{data.scientific_disclaimer}</div>
          </div>

          {data?.evidence_fusion?.status === 'completed' && (
            <div className="glass-panel rounded-xl p-4 overflow-x-auto text-xs space-y-2 border-violet-500/30">
              <div className="font-semibold uppercase tracking-wider text-violet-300">
                Spatiotemporal Evidence Fusion ({data.evidence_fusion.multiple_testing_correction})
              </div>
              <div className="text-[11px] text-slate-400">{data.evidence_fusion.non_spatial_note}</div>
              <table className="w-full text-left">
                <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">Variables</th>
                    <th className="py-1.5 pr-3">Pearson r / Spearman ρ</th>
                    <th className="py-1.5 pr-3">Best Lag</th>
                    <th className="py-1.5 pr-3">Bonferroni p</th>
                    <th className="py-1.5">Evidence Quality</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(data.evidence_fusion.relationships || []).map((rel: any) => (
                    <tr key={rel.relationship_id}>
                      <td className="py-1.5 pr-3 font-mono text-slate-200">{rel.variables.join(' ↔ ')}</td>
                      <td className="py-1.5 pr-3 font-mono text-cyan-300">{rel.pearson_r} / {rel.spearman_rho}</td>
                      <td className="py-1.5 pr-3 font-mono text-slate-300">{rel.best_lag_hours}h (r={rel.best_lag_r})</td>
                      <td className="py-1.5 pr-3 font-mono text-amber-300">{rel.adjusted_p_value_bonferroni}</td>
                      <td className="py-1.5 font-mono text-emerald-300">{rel.evidence_quality}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 glass-panel rounded-xl p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                Knowledge Graph Nodes ({nodes.length})
              </h3>
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">Node</th>
                    <th className="py-1.5 pr-3">Domain</th>
                    <th className="py-1.5 pr-3">Provenance</th>
                    <th className="py-1.5">Degree</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {nodes.map((n) => (
                    <tr key={n.id}>
                      <td className="py-1.5 pr-3 text-slate-200">{n.label}</td>
                      <td className="py-1.5 pr-3 capitalize text-cyan-300">{n.domain}</td>
                      <td className="py-1.5 pr-3 font-mono text-[10px] text-amber-200">{n.provenance}</td>
                      <td className="py-1.5 font-mono text-violet-300">{n.degree}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-6 glass-panel rounded-xl p-4 overflow-x-auto">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
                Correlation Edges ({edges.length})
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {edges.slice(0, 20).map((ed, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="font-mono text-[11px] text-cyan-300">
                      {ed.source} ↔ {ed.target} ({ed.relationship})
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      {ed.evidence} · Weight: {ed.weight}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-xl p-4 overflow-x-auto">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-3">
              Unified Scientific Event Feed ({events.length})
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5 pr-3">ID</th>
                  <th className="py-1.5 pr-3">Domain</th>
                  <th className="py-1.5 pr-3">Source</th>
                  <th className="py-1.5 pr-3">Provenance</th>
                  <th className="py-1.5">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {events.map((ev) => (
                  <tr key={ev.event_id}>
                    <td className="py-1.5 pr-3 font-mono text-slate-300">{ev.event_id}</td>
                    <td className="py-1.5 pr-3 capitalize text-cyan-300">{ev.domain}</td>
                    <td className="py-1.5 pr-3 text-slate-200">{ev.source}</td>
                    <td className="py-1.5 pr-3 font-mono text-[10px] text-amber-200">{ev.provenance}</td>
                    <td className="py-1.5 font-mono text-emerald-300">{ev.confidence}</td>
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
