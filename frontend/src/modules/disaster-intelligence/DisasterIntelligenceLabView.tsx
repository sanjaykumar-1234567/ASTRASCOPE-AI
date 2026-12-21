import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, Globe2, Layers } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

export const DisasterIntelligenceLabView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    astrascopeApi
      .getDisasterIntelligenceV4()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load disaster intelligence'))
      .finally(() => setLoading(false));
  }, []);

  const capabilities: any[] = data?.capabilities || [];
  const rasters: any[] = data?.rasters || [];
  const isReady = data?.status === 'ready' && rasters.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-400" />
          Disaster &amp; Environmental Intelligence Lab
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Multispectral GeoTIFF indices (NDVI, NDWI, NBR, NDBI) for deforestation, urban growth, flood extent, and wildfire burn-scars.
        </p>
      </div>

      {loading && <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Checking geospatial raster readiness...</div>}
      {!loading && error && <div className="glass-panel rounded-xl p-4 text-xs text-rose-300">{error}</div>}

      {!loading && data && (
        <>
          <div
            className={`glass-panel rounded-xl p-4 text-xs flex items-start gap-3 ${
              isReady
                ? 'border-emerald-500/30 bg-emerald-950/20'
                : 'border-amber-500/30 bg-amber-950/20'
            }`}
          >
            {isReady ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className={`font-semibold ${isReady ? 'text-emerald-200' : 'text-amber-200'}`}>
                Pipeline Status: {data.status} ({data.rasters_found} multi-band GeoTIFF(s) found)
              </div>
              {data.note && (
                <p className={`mt-0.5 ${isReady ? 'text-emerald-100/80' : 'text-amber-100/80'}`}>
                  {data.note}
                </p>
              )}
            </div>
          </div>

          {rasters.length > 0 && (
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-cyan-400" />
                Georeferenced Multispectral Rasters &amp; Computed Indices
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {rasters.map((item, idx) => {
                  const meta = item.metadata || {};
                  const idxData = item.spectral_indices || {};
                  const bounds = meta.bounds;
                  return (
                    <div key={meta.filename || idx} className="glass-panel rounded-xl p-4 text-xs space-y-3 border-cyan-500/20">
                      <div className="flex items-start gap-3">
                        {meta.preview_data_uri && (
                          <img
                            src={meta.preview_data_uri}
                            alt={meta.filename}
                            className="w-20 h-20 rounded-lg object-cover border border-slate-700/80 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-white truncate">{meta.filename}</span>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300 shrink-0">
                              {meta.crs || 'Unknown CRS'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{meta.source}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {meta.width}×{meta.height} px · {meta.bands} bands · {meta.acquisition_date}
                          </div>
                          {bounds && (
                            <div className="text-[10px] text-cyan-300/90 font-mono">
                              Bounds: [{bounds.west.toFixed(3)}, {bounds.south.toFixed(3)}] → [{bounds.east.toFixed(3)}, {bounds.north.toFixed(3)}]
                            </div>
                          )}
                        </div>
                      </div>

                      {idxData && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                          {idxData.NDVI && (
                            <div className="rounded-lg bg-slate-900/70 border border-emerald-500/20 p-2.5">
                              <div className="text-[10px] font-mono text-emerald-300">NDVI (Vegetation)</div>
                              <div className="text-sm font-bold text-white mt-0.5">{idxData.NDVI.mean.toFixed(3)}</div>
                              <div className="text-[10px] text-slate-400">
                                Veg: {(idxData.NDVI.vegetation_fraction * 100).toFixed(1)}%
                              </div>
                            </div>
                          )}
                          {idxData.NDWI && (
                            <div className="rounded-lg bg-slate-900/70 border border-cyan-500/20 p-2.5">
                              <div className="text-[10px] font-mono text-cyan-300">NDWI (Water)</div>
                              <div className="text-sm font-bold text-white mt-0.5">{idxData.NDWI.mean.toFixed(3)}</div>
                              <div className="text-[10px] text-slate-400">
                                Water: {(idxData.NDWI.water_fraction * 100).toFixed(1)}%
                              </div>
                            </div>
                          )}
                          {idxData.NDBI && (
                            <div className="rounded-lg bg-slate-900/70 border border-violet-500/20 p-2.5">
                              <div className="text-[10px] font-mono text-violet-300">NDBI (Built-Up)</div>
                              <div className="text-sm font-bold text-white mt-0.5">{idxData.NDBI.mean.toFixed(3)}</div>
                              <div className="text-[10px] text-slate-400">
                                Urban: {(idxData.NDBI.built_up_fraction * 100).toFixed(1)}%
                              </div>
                            </div>
                          )}
                          {idxData.NBR && (
                            <div className="rounded-lg bg-slate-900/70 border border-amber-500/20 p-2.5">
                              <div className="text-[10px] font-mono text-amber-300">NBR (Burn Ratio)</div>
                              <div className="text-sm font-bold text-white mt-0.5">{idxData.NBR.mean.toFixed(3)}</div>
                              <div className="text-[10px] text-slate-400">
                                Low-NBR: {(idxData.NBR.burn_scar_fraction * 100).toFixed(1)}%
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {capabilities.map((cap) => (
              <div key={cap.id} className="glass-panel rounded-xl p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{cap.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-cyan-500/30 font-mono text-[10px] text-cyan-300">
                    {cap.index}
                  </span>
                </div>
                <p className="text-slate-400">{cap.description}</p>
                <div className="text-[11px] font-mono text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-violet-400" />
                  Bands: {(cap.required_bands || []).join(' + ')}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
