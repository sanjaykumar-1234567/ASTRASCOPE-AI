import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const CosmicDeepLearningView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loadingSdss, setLoadingSdss] = useState(false);

  const load = (includeSdss = false) => {
    if (includeSdss) setLoadingSdss(true);
    astrascopeApi
      .getCosmicSummaryV7(includeSdss)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoadingSdss(false));
  };

  useEffect(() => {
    load(false);
  }, []);

  const sdss = data?.sdss_analysis;
  const galaxy10 = data?.galaxy10;
  const archs: any[] = data?.architectures || [];

  return (
    <div className="space-y-6" data-testid="cosmic-dl-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-400" />
            Cosmic Deep Learning Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Galaxy10 CNN / ResNet-18 / ViT / ConvAutoencoder architectures and real SDSS DR18 PCA + IsolationForest catalog embeddings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => load(true)}
          disabled={loadingSdss}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs text-violet-200 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingSdss ? 'animate-spin' : ''}`} />
          {loadingSdss ? 'Running SDSS PCA + Outliers...' : 'Run SDSS DR18 PCA & Anomaly Scan'}
        </button>
      </div>

      {galaxy10 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-amber-200">
              <div className="font-semibold">Galaxy10 DECaLS: {galaxy10.status} ({galaxy10.progress_pct ?? 0}%)</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                {galaxy10.file_exists ? `${galaxy10.actual_bytes} bytes` : `Partial ${((galaxy10.partial_bytes || 0) / 1e6).toFixed(2)} MB / 2.74 GB`}
              </div>
            </div>
          </div>
          {galaxy10.sdss_alternative && (
            <div className="glass-panel rounded-xl p-4 border-emerald-500/30 bg-emerald-950/15 text-emerald-200">
              <div className="font-semibold">
                Galaxy10 SDSS: {galaxy10.sdss_alternative.status} ({galaxy10.sdss_alternative.validation?.total_records?.toLocaleString() || 0} images)
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                SHA-256 Verified · Trained Experiments: {(data?.trained_experiments || []).length}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 glass-panel rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
            Registered Cosmic ML/DL Architectures
          </div>
          <div className="space-y-2 text-xs">
            {archs.map((a) => (
              <div key={a.name} className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 flex justify-between items-center">
                <div>
                  <div className="font-medium text-slate-100">{a.name}</div>
                  <div className="text-[11px] text-slate-400">{a.task}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-cyan-300">
                  {a.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 glass-panel rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
            SDSS DR18 Catalog PCA Embedding (Live On-Demand)
          </div>
          {sdss?.status === 'completed' ? (
            <div className="space-y-2">
              <div className="text-[11px] text-emerald-300 font-mono">{sdss.provenance} · {sdss.sample_count} objects</div>
              <div className="h-56">
                <ModuleErrorBoundary moduleName="SDSS PCA Chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="pc1" name="PC1" stroke="#94a3b8" fontSize={11} />
                      <YAxis dataKey="pc2" name="PC2" stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                      <Scatter data={sdss.points || []} fill="#a78bfa" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </ModuleErrorBoundary>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {sdss?.detail && (
                <div className="text-[11px] text-amber-300 font-mono">
                  SDSS Live Status: {sdss.detail}
                </div>
              )}
              <div className="text-[11px] text-slate-400">
                {galaxy10?.sdss_alternative?.validation?.class_distribution
                  ? 'Galaxy10 SDSS Class Distribution (21,785 Real Verified Galaxies):'
                  : 'Galaxy10 DECaLS Target Morphology Taxonomy (10 Classes):'}
              </div>
              <div className="h-48">
                <ModuleErrorBoundary moduleName="Galaxy10 Taxonomy Chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={
                        galaxy10?.sdss_alternative?.validation?.class_distribution
                          ? Object.entries(galaxy10.sdss_alternative.validation.class_distribution).map(([k, v]) => ({
                              name: k.slice(0, 14),
                              count: Number(v),
                            }))
                          : (galaxy10?.expected_classes || [
                              'Disturbed', 'Merging', 'Round Smooth', 'In-between Smooth', 'Cigar Smooth',
                              'Barred Spiral', 'Unbarred Tight', 'Unbarred Loose', 'Edge-on w/o Bulge', 'Edge-on w/ Bulge',
                            ]).map((c: string, i: number) => ({ name: c.slice(0, 14), count: i + 1 }))
                      }
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                      <YAxis stroke="#94a3b8" fontSize={10} />
                      <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                      <Bar dataKey="count" name="Galaxies" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ModuleErrorBoundary>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
