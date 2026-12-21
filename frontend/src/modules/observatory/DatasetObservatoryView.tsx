import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import { astrascopeApi, type DatasetV2Summary } from '../../services/api';

export const DatasetObservatoryView: React.FC = () => {
  const [datasets, setDatasets] = useState<DatasetV2Summary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('eurosat-rgb');
  const [samples, setSamples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const list = await astrascopeApi.getDatasetsV2();
      setDatasets(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!selectedSlug) return;
    astrascopeApi
      .getDatasetSamplesV2(selectedSlug, 12)
      .then((res) => setSamples(res.samples || []))
      .catch(() => setSamples([]));
  }, [selectedSlug]);

  const active = datasets.find((d) => d.slug === selectedSlug) || datasets[0];
  const quality = active?.manifest?.data_quality_results || {};
  const classDist = quality.class_distribution
    ? Object.entries(quality.class_distribution).map(([name, count]) => ({
        name: name.length > 14 ? `${name.slice(0, 12)}…` : name,
        count: Number(count),
      }))
    : [];
  const missingStats = quality.missing_value_stats
    ? Object.entries(quality.missing_value_stats as Record<string, { missing_count: number; missing_pct: number }>)
    : [];

  const handleReprocess = async (slug: string) => {
    setActionMsg(`Running validation & processing pipeline for ${slug}...`);
    try {
      await astrascopeApi.processDatasetV2(slug);
      await loadAll();
      setActionMsg(`Completed pipeline for ${slug}.`);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Pipeline error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" />
            Dataset Observatory
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real scientific dataset inventory, quality scores, class distributions, missing-value diagnostics, and sample exploration.
          </p>
        </div>
        {actionMsg && (
          <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-cyan-500/30 text-xs text-cyan-200">
            {actionMsg}
          </div>
        )}
      </div>

      {loading ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Loading dataset observatory...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {datasets.map((ds) => {
              const selected = ds.slug === active?.slug;
              const isReady = ds.processing_status === 'processed';
              return (
                <button
                  key={ds.slug}
                  type="button"
                  onClick={() => setSelectedSlug(ds.slug)}
                  className={`glass-panel rounded-xl p-4 text-left transition border ${
                    selected ? 'border-cyan-400/70 bg-cyan-500/10' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-900 text-cyan-300">
                      {ds.domain}
                    </span>
                    {isReady ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Processed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-400">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Manual Acquisition
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-white">{ds.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1 truncate">{ds.source}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2 rounded bg-slate-900/70">
                      <div className="text-[10px] text-slate-400">RECORDS</div>
                      <div className="text-slate-100">{ds.number_of_records.toLocaleString()}</div>
                    </div>
                    <div className="p-2 rounded bg-slate-900/70">
                      <div className="text-[10px] text-slate-400">QUALITY</div>
                      <div className="text-cyan-300">
                        {ds.quality_score !== null ? `${ds.quality_score}/100` : 'N/A'}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {active && (
            <div className="glass-panel rounded-xl p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white">{active.name}</h2>
                  <div className="text-xs text-slate-400 mt-0.5">
                    License: <span className="text-slate-200">{active.license}</span> · Version:{' '}
                    <span className="font-mono text-cyan-300">{active.manifest?.version || 'N/A'}</span>
                  </div>
                  {quality.quality_formula && (
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      Quality Formula: {quality.quality_formula}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleReprocess(active.slug)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 transition shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Run Validation &amp; Pipeline
                </button>
              </div>

              {active.processing_status !== 'processed' ? (
                <div className="p-4 rounded-lg bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200">
                  <div className="font-semibold mb-1">Dataset Not Yet Downloaded</div>
                  <p>{active.manual_instructions}</p>
                </div>
              ) : (
                <>
                  {classDist.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
                        Class Distribution ({active.number_of_records.toLocaleString()} samples)
                      </h3>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={classDist}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                            <YAxis stroke="#94a3b8" fontSize={11} />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                            />
                            <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {missingStats.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-300 mb-2">
                        Sensor Missing-Value &amp; Outlier Analysis
                      </h3>
                      <div className="overflow-x-auto max-h-60">
                        <table className="w-full text-left text-xs">
                          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="py-1.5 pr-4">Feature</th>
                              <th className="py-1.5 pr-4">Missing Count (-200 / NaN)</th>
                              <th className="py-1.5 pr-4">Missing %</th>
                              <th className="py-1.5">IQR Outliers</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {missingStats.map(([col, st]) => (
                              <tr key={col}>
                                <td className="py-1.5 pr-4 font-mono text-slate-200">{col}</td>
                                <td className="py-1.5 pr-4 font-mono text-slate-300">{st.missing_count}</td>
                                <td className="py-1.5 pr-4 font-mono text-amber-300">{st.missing_pct}%</td>
                                <td className="py-1.5 font-mono text-slate-400">
                                  {quality.iqr_outlier_counts?.[col] ?? 0}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {active.slug === 'eurosat-rgb' && samples.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
                        Real EuroSAT Image Sample Explorer (64×64 RGB Sentinel-2 Patches)
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                        {samples.map((s) => (
                          <div key={s.filepath} className="rounded-lg bg-slate-900/80 border border-slate-800 p-2">
                            <img
                              src={s.image_data_uri}
                              alt={s.class_name}
                              className="w-full aspect-square object-cover rounded"
                            />
                            <div className="text-[11px] font-medium text-slate-200 mt-1.5 truncate">
                              {s.class_name}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {active.slug === 'uci-air-quality' && samples.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-3">
                        Recent Test-Window Time-Series Explorer (CO(GT) &amp; NO2(GT))
                      </h3>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={samples}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <XAxis dataKey="timestamp" stroke="#94a3b8" fontSize={10} tick={false} />
                            <YAxis stroke="#94a3b8" fontSize={11} />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }}
                            />
                            <Line type="monotone" dataKey="CO(GT)" stroke="#22d3ee" dot={false} strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
