import React, { useEffect, useState } from 'react';
import { Bot, Search, ShieldCheck } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const ResearchAgentView: React.FC = () => {
  const [query, setQuery] = useState('Audit live atmospheric and planetary operations, experiments, and dataset gaps');
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [activeReport, setActiveReport] = useState<Record<string, any> | null>(null);
  const [running, setRunning] = useState(false);

  const loadHistory = () => {
    astrascopeApi
      .listInvestigationsV9()
      .then((res) => {
        const list = res.investigations || [];
        setInvestigations(list);
        if (!activeReport && list.length > 0) {
          const withHyp = list.find((inv: any) =>
            (inv.findings || []).some((f: any) => String(f.evidence_ref || '').startsWith('HYP-'))
          );
          setActiveReport(withHyp || list[0]);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleInvestigate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setRunning(true);
    try {
      const res = await astrascopeApi.investigateAgentV9(query);
      setActiveReport(res);
      loadHistory();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="research-agent-view">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Bot className="w-5 h-5 text-violet-400" />
          Scientific AI Research Agent
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Controlled tool-grounded investigation agent. Every claim links directly to stored dataset, experiment, inference, or event records — no fabricated citations.
        </p>
      </div>

      <form onSubmit={handleInvestigate} className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask the agent to investigate datasets, experiments, inferences, or events..."
          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100"
        />
        <button
          type="submit"
          disabled={running}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200 disabled:opacity-50"
        >
          <Search className="w-3.5 h-3.5" />
          {running ? 'Investigating...' : 'Run Investigation'}
        </button>
      </form>

      {activeReport && (
        <div className="glass-panel rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-white">{activeReport.title}</div>
            <div className="font-mono text-[11px] text-cyan-300">{activeReport.investigation_uid}</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(activeReport.tools_used || []).map((t: string) => (
              <span key={t} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-[10px] text-slate-300">
                tool:{t}
              </span>
            ))}
          </div>

          <div className="space-y-2">
            {(activeReport.findings || []).map((f: any, idx: number) => (
              <div key={idx} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 font-mono text-[10px]">
                    {f.claim_type}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                    <ShieldCheck className="w-3 h-3" /> ref: {f.evidence_ref}
                  </span>
                </div>
                <div className="text-slate-200">{f.statement}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {investigations.length > 0 && (
        <div className="glass-panel rounded-xl p-4 text-xs space-y-2">
          <div className="font-semibold uppercase tracking-wider text-cyan-300">Saved Investigation History ({investigations.length})</div>
          <div className="space-y-1.5">
            {investigations.map((inv) => (
              <button
                key={inv.investigation_uid}
                type="button"
                onClick={() => setActiveReport(inv)}
                className="w-full text-left p-2.5 rounded bg-slate-900/60 hover:bg-slate-900 border border-slate-800 flex justify-between"
              >
                <span className="text-slate-200 truncate">{inv.title}</span>
                <span className="font-mono text-slate-400">{inv.investigation_uid}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
