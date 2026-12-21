import React, { useEffect, useState } from 'react';
import { AlertTriangle, CloudDownload, Wind } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';
import { AtmosphericGlobe3D } from '../../visualization/atmosphere/AtmosphericGlobe3D';

export const Atmospheric3DLabView: React.FC = () => {
  const [anomData, setAnomData] = useState<Record<string, any> | null>(null);
  const [openMeteo, setOpenMeteo] = useState<Record<string, any> | null>(null);
  const [hourIdx, setHourIdx] = useState(0);
  const [loadingMeteo, setLoadingMeteo] = useState(false);
  const [meteoErr, setMeteoErr] = useState<string | null>(null);

  useEffect(() => {
    astrascopeApi.getAtmosphericAnomaliesV4(2.5, false).then(setAnomData).catch(() => setAnomData(null));
  }, []);

  const handleLoadOpenMeteo = async () => {
    setLoadingMeteo(true);
    setMeteoErr(null);
    try {
      const res = await astrascopeApi.ingestOpenMeteoV6({
        latitude: 41.9028,
        longitude: 12.4964,
        location_name: 'Rome Observatory (UCI Reference)',
      });
      setOpenMeteo(res);
      setHourIdx(0);
    } catch (err) {
      setMeteoErr(err instanceof Error ? err.message : 'Open-Meteo ingestion failed');
    } finally {
      setLoadingMeteo(false);
    }
  };

  const hourly = openMeteo?.hourly;
  const times: string[] = hourly?.time || [];
  const activeHour = Math.min(hourIdx, Math.max(0, times.length - 1));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Wind className="w-5 h-5 text-sky-400" />
            Atmospheric 3D Laboratory
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Multi-shell atmospheric column visualization paired with UCI Air Quality diagnostics and on-demand Open-Meteo ECMWF/ERA5 profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadOpenMeteo}
          disabled={loadingMeteo}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200 disabled:opacity-50"
        >
          <CloudDownload className="w-3.5 h-3.5" />
          {loadingMeteo ? 'Ingesting Open-Meteo...' : 'Load Open-Meteo (Rome 41.9°N)'}
        </button>
      </div>

      <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 text-xs flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-amber-200">
          <span className="font-mono font-semibold">[SIMULATED SCENARIO]</span> The 3D wind-particle and atmospheric shell scene is illustrative — not a live global weather feed. UCI Air Quality and Open-Meteo metrics below are explicitly provenance-tagged.
        </div>
      </div>

      {meteoErr && (
        <div className="glass-panel rounded-xl p-3 text-xs text-rose-300 border-rose-500/30">{meteoErr}</div>
      )}

      {openMeteo && times.length > 0 && (
        <div className="glass-panel rounded-xl p-4 space-y-3 text-xs border-cyan-500/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-white">{openMeteo.location_name}</span>{' '}
              <span className="font-mono text-emerald-300">[{openMeteo.provenance}]</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={times.length - 1}
                value={activeHour}
                onChange={(e) => setHourIdx(Number(e.target.value))}
                className="w-32 accent-cyan-400"
                aria-label="Atmospheric forecast hour"
              />
              <span className="font-mono text-cyan-300">{times[activeHour]}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Temperature</div>
              <div className="font-mono text-white">{hourly.temperature_2m?.[activeHour]} °C</div>
            </div>
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Wind Speed</div>
              <div className="font-mono text-cyan-300">{hourly.wind_speed_10m?.[activeHour]} km/h</div>
            </div>
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Wind Dir</div>
              <div className="font-mono text-slate-200">{hourly.wind_direction_10m?.[activeHour]}°</div>
            </div>
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Pressure</div>
              <div className="font-mono text-violet-300">{hourly.surface_pressure?.[activeHour]} hPa</div>
            </div>
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Cloud Cover</div>
              <div className="font-mono text-slate-200">{hourly.cloud_cover?.[activeHour]}%</div>
            </div>
            <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
              <div className="text-[10px] text-slate-400">Precipitation</div>
              <div className="font-mono text-sky-300">{hourly.precipitation?.[activeHour]} mm</div>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            Attribution: {openMeteo.attribution} · SHA-256: {String(openMeteo.sha256_checksum || '').slice(0, 16)}...
          </div>
        </div>
      )}

      <ModuleErrorBoundary moduleName="Atmospheric 3D Scene">
        <AtmosphericGlobe3D />
      </ModuleErrorBoundary>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="glass-panel rounded-xl p-4 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-cyan-300">
            Standard Atmospheric Composition
          </div>
          <div className="space-y-1 text-slate-300">
            <div>Nitrogen (N₂): <span className="font-mono text-cyan-300">78.08%</span></div>
            <div>Oxygen (O₂): <span className="font-mono text-cyan-300">20.95%</span></div>
            <div>Argon (Ar): <span className="font-mono text-slate-300">0.93%</span></div>
            <div>CO₂ &amp; Trace Gases: <span className="font-mono text-slate-300">~0.04%</span></div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-violet-300">
            Real UCI Air Quality Anomaly Summary
          </div>
          {anomData ? (
            <div className="space-y-1 text-slate-300">
              <div>Observations Checked: <span className="font-mono text-white">{anomData.total_observations}</span></div>
              <div>Detected CO(GT) Spikes (|Z| ≥ 2.5): <span className="font-mono text-amber-300">{anomData.anomaly_count}</span></div>
              <div>Stagnation Risk Hours: <span className="font-mono text-rose-300">{anomData.stagnation_risk_hours}</span></div>
            </div>
          ) : (
            <div className="text-slate-500">Connecting to backend anomaly diagnostics...</div>
          )}
        </div>
      </div>
    </div>
  );
};
