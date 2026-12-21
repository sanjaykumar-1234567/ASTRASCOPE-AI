import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Play, Sliders } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

const SCENARIOS = [
  { id: 'wildfire_spread', label: 'Wildfire Spread' },
  { id: 'flood_extent', label: 'Flood Extent' },
  { id: 'pollution_dispersion', label: 'Pollution Dispersion' },
  { id: 'vegetation_change', label: 'Vegetation Change' },
];

export const SimulationStudioView: React.FC = () => {
  const [scenario, setScenario] = useState('wildfire_spread');
  const [windSpeed, setWindSpeed] = useState(14);
  const [windDir, setWindDir] = useState(45);
  const [moisture, setMoisture] = useState(0.35);
  const [intensity, setIntensity] = useState(1.2);
  const [result, setResult] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runSim = async () => {
    setError(null);
    try {
      const res = await astrascopeApi.runSimulationV4({
        scenario,
        wind_speed: windSpeed,
        wind_direction_deg: windDir,
        moisture_or_roughness: moisture,
        intensity,
        steps: 12,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    }
  };

  useEffect(() => {
    runSim();
  }, [scenario]);

  const grid: number[][] = result?.grid || [];
  const timeline: any[] = result?.timeline || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-violet-400" />
            Scientific Simulation Studio
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Parameter-driven simplified scenario modeling with transparent physical assumptions.
          </p>
        </div>
        <button
          type="button"
          onClick={runSim}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-500/20 border border-violet-400/50 text-xs font-medium text-violet-200"
        >
          <Play className="w-3.5 h-3.5" /> Run Scenario
        </button>
      </div>

      <div className="glass-panel rounded-xl p-4 border-amber-500/30 bg-amber-950/20 text-xs flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-mono font-semibold text-amber-200">
            [{result?.provenance || 'SIMPLIFIED SCENARIO'}]
          </span>{' '}
          <span className="text-amber-100/80">
            {result?.disclaimer || 'Illustrative parameter-driven scenario, NOT a validated physical forecast.'}
          </span>
        </div>
      </div>

      {error && <div className="glass-panel rounded-xl p-4 text-xs text-rose-300">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 glass-panel rounded-xl p-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScenario(s.id)}
                className={`p-2 rounded-lg border text-left transition ${
                  scenario === s.id
                    ? 'bg-violet-500/20 border-violet-400/60 text-violet-100'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Wind / Flow Speed</span>
              <span className="font-mono text-cyan-300">{windSpeed} m/s</span>
            </div>
            <input type="range" min={0} max={40} value={windSpeed} onChange={(e) => setWindSpeed(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Direction Azimuth</span>
              <span className="font-mono text-cyan-300">{windDir}°</span>
            </div>
            <input type="range" min={0} max={360} value={windDir} onChange={(e) => setWindDir(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Moisture / Resistance</span>
              <span className="font-mono text-cyan-300">{moisture.toFixed(2)}</span>
            </div>
            <input type="range" min={0.05} max={0.95} step={0.05} value={moisture} onChange={(e) => setMoisture(Number(e.target.value))} className="w-full accent-violet-400" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span>Forcing Intensity</span>
              <span className="font-mono text-cyan-300">{intensity.toFixed(1)}x</span>
            </div>
            <input type="range" min={0.3} max={2.5} step={0.1} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full accent-amber-400" />
          </div>

          {result?.assumptions && (
            <div className="p-2.5 rounded bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
              <strong className="text-slate-300">Assumptions:</strong> {result.assumptions}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 glass-panel rounded-xl p-4 flex flex-col items-center justify-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3 self-start">
            20×20 Spatial Intensity Field
          </div>
          <div className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
            {grid.flatMap((row, rIdx) =>
              row.map((val, cIdx) => (
                <div
                  key={`${rIdx}-${cIdx}`}
                  className="w-3.5 h-3.5 rounded-[2px]"
                  style={{
                    backgroundColor:
                      val > 0.65
                        ? `rgba(245, 158, 11, ${Math.min(1, val)})`
                        : val > 0.15
                          ? `rgba(6, 182, 212, ${Math.min(1, val + 0.15)})`
                          : 'rgba(15, 23, 42, 0.85)',
                  }}
                  title={`(${rIdx},${cIdx}): ${val}`}
                />
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
            Affected Area Evolution
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="step" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#1e293b', fontSize: '12px' }} />
                <Line type="monotone" dataKey="affected_cells" stroke="#22d3ee" strokeWidth={2} name="Affected Cells" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
