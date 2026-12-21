import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { GeoJsonLayer, PathLayer, PolygonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { Eye, EyeOff, Globe2, Map, Pause, Play, Radio, RefreshCw, RotateCcw } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';
import { GRATICULE_PATHS, WORLD_CONTINENTS_GEOJSON } from '../../visualization/data/worldCoastlines';
import type { Sgp4SatelliteData } from '../../visualization/satellite/Sgp4CesiumObservatory';

const Sgp4CesiumObservatory = lazy(() =>
  import('../../visualization/satellite/Sgp4CesiumObservatory').then((m) => ({
    default: m.Sgp4CesiumObservatory,
  }))
);

const DEFAULT_COLORS = ['#22d3ee', '#a78bfa', '#34d399', '#f59e0b'];

function hexToRgba(hex: string, alpha: number): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 34;
  const g = parseInt(clean.slice(2, 4), 16) || 211;
  const b = parseInt(clean.slice(4, 6), 16) || 238;
  return [r, g, b, alpha];
}

function computeClientFootprintRing(latDeg: number, lonDeg: number, radiusKm: number, steps = 36): [number, number][] {
  if (radiusKm <= 0) return [];
  const R = 6378.137;
  const lat1 = (latDeg * Math.PI) / 180;
  const lon1 = (lonDeg * Math.PI) / 180;
  const ang = radiusKm / R;
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const brng = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(ang) + Math.cos(lat1) * Math.sin(ang) * Math.cos(brng));
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brng) * Math.sin(ang) * Math.cos(lat1),
        Math.cos(ang) - Math.sin(lat1) * Math.sin(lat2)
      );
    let ptLon = (((lon2 * 180) / Math.PI + 180) % 360) - 180;
    if (ptLon < -180) ptLon += 360;
    const ptLat = Math.max(-89.9, Math.min(89.9, (lat2 * 180) / Math.PI));
    if (ptLon - lonDeg > 180) ptLon -= 360;
    if (ptLon - lonDeg < -180) ptLon += 360;
    ring.push([Number(ptLon.toFixed(4)), Number(ptLat.toFixed(4))]);
  }
  return ring;
}

function splitSegmentsClient(track: { lon: number; lat: number }[]): [number, number][][] {
  if (!track || track.length < 2) return [];
  const segs: [number, number][][] = [];
  let curr: [number, number][] = [[track[0].lon, track[0].lat]];
  for (let i = 1; i < track.length; i += 1) {
    const [pLon, pLat] = [track[i - 1].lon, track[i - 1].lat];
    const [cLon, cLat] = [track[i].lon, track[i].lat];
    const dlon = cLon - pLon;
    if (Math.abs(dlon) > 180) {
      const adj = dlon > 180 ? cLon - 360 : cLon + 360;
      const bnd = dlon > 180 ? -180 : 180;
      const t = Math.abs(adj - pLon) > 1e-6 ? (bnd - pLon) / (adj - pLon) : 0.5;
      const crossLat = Number((pLat + t * (cLat - pLat)).toFixed(4));
      curr.push([bnd, crossLat]);
      if (curr.length >= 2) segs.push(curr);
      curr = [[bnd === -180 ? 180 : -180, crossLat], [cLon, cLat]];
    } else {
      curr.push([cLon, cLat]);
    }
  }
  if (curr.length >= 2) segs.push(curr);
  return segs;
}

export const SatelliteMissionLabView: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [duration, setDuration] = useState(90);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [visibleIds, setVisibleIds] = useState<Record<number, boolean>>({});
  const [selectedNoradId, setSelectedNoradId] = useState<number | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const load = (dur: number) => {
    setLoading(true);
    setError(null);
    astrascopeApi
      .getSatelliteMissionsV4(dur, 3)
      .then((res) => {
        setData(res);
        setStepIndex(0);
        const sats: Sgp4SatelliteData[] = res?.satellites || [];
        if (sats.length > 0) {
          setSelectedNoradId((prev) => prev ?? sats[0].norad_id);
          setVisibleIds((prev) => {
            const next = { ...prev };
            sats.forEach((s) => {
              if (next[s.norad_id] === undefined) next[s.norad_id] = true;
            });
            return next;
          });
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load SGP4 missions'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(duration);
  }, [duration]);

  const satellites: Sgp4SatelliteData[] = useMemo(() => {
    const raw: Sgp4SatelliteData[] = data?.satellites || [];
    return raw.map((s, idx) => ({
      ...s,
      color: s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      ground_track_segments:
        s.ground_track_segments && s.ground_track_segments.length > 0
          ? s.ground_track_segments
          : splitSegmentsClient(s.ground_track || []),
    }));
  }, [data]);

  const maxSteps = useMemo(() => {
    return satellites.reduce((acc, s) => Math.max(acc, (s.ground_track?.length || 1) - 1), 0);
  }, [satellites]);

  useEffect(() => {
    if (!isPlaying || maxSteps <= 0) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev >= maxSteps ? 0 : prev + 1));
    }, 450);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxSteps]);

  const visibleSatellites = useMemo(
    () => satellites.filter((s) => visibleIds[s.norad_id] !== false),
    [satellites, visibleIds]
  );

  const trackSegmentItems = useMemo(() => {
    const items: { name: string; norad_id: number; color: string; path: [number, number][] }[] = [];
    visibleSatellites.forEach((s) => {
      (s.ground_track_segments || []).forEach((seg) => {
        if (seg.length >= 2) {
          items.push({ name: s.name, norad_id: s.norad_id, color: s.color || '#22d3ee', path: seg });
        }
      });
    });
    return items;
  }, [visibleSatellites]);

  const activeMarkers = useMemo(() => {
    return visibleSatellites.map((s) => {
      const idx = Math.min(stepIndex, Math.max(0, s.ground_track.length - 1));
      const pt = s.ground_track[idx] || s.current_position;
      const nextPt = s.ground_track[Math.min(idx + 1, s.ground_track.length - 1)] || pt;
      const footprintRing =
        idx === 0 && s.footprint_polygon && s.footprint_polygon.length > 3
          ? s.footprint_polygon
          : computeClientFootprintRing(pt.lat, pt.lon, pt.footprint_radius_km);
      return {
        name: s.name,
        norad_id: s.norad_id,
        color: s.color || '#22d3ee',
        position: [pt.lon, pt.lat] as [number, number],
        directionSegment: [
          [pt.lon, pt.lat],
          [nextPt.lon, nextPt.lat],
        ] as [number, number][],
        lat: pt.lat,
        lon: pt.lon,
        alt_km: pt.alt_km,
        speed_kms: pt.speed_kms,
        footprint_radius_km: pt.footprint_radius_km,
        timestamp: pt.timestamp,
        footprintRing,
      };
    });
  }, [visibleSatellites, stepIndex]);

  const layers = useMemo(
    () => [
      new PathLayer({
        id: 'geo-graticule',
        data: GRATICULE_PATHS.map((p, i) => ({ id: i, path: p })),
        getPath: (d: { path: [number, number][] }) => d.path,
        getColor: [30, 41, 59, 130],
        widthMinPixels: 1,
      }),
      new GeoJsonLayer({
        id: 'world-coastlines',
        data: WORLD_CONTINENTS_GEOJSON as never,
        filled: true,
        stroked: true,
        getFillColor: [15, 23, 42, 220],
        getLineColor: [56, 189, 248, 95],
        lineWidthMinPixels: 1,
      }),
      new PathLayer({
        id: 'sgp4-ground-tracks-split',
        data: trackSegmentItems,
        getPath: (d) => d.path,
        getColor: (d) => hexToRgba(d.color, 215),
        widthMinPixels: 2.2,
        pickable: true,
      }),
      new PolygonLayer({
        id: 'sgp4-geodetic-footprints',
        data: activeMarkers.filter((m) => m.footprintRing.length > 3),
        getPolygon: (d) => d.footprintRing,
        getFillColor: (d) => hexToRgba(d.color, 40),
        getLineColor: (d) => hexToRgba(d.color, 180),
        stroked: true,
        lineWidthMinPixels: 1.5,
        pickable: true,
      }),
      new PathLayer({
        id: 'sgp4-direction-vectors',
        data: activeMarkers.filter(
          (m) => Math.abs(m.directionSegment[0][0] - m.directionSegment[1][0]) < 180
        ),
        getPath: (d) => d.directionSegment,
        getColor: [255, 255, 255, 220],
        widthMinPixels: 2.5,
      }),
      new ScatterplotLayer({
        id: 'sgp4-current-positions',
        data: activeMarkers,
        getPosition: (d) => d.position,
        getRadius: 120000,
        getFillColor: (d) => hexToRgba(d.color, 245),
        getLineColor: [255, 255, 255, 240],
        stroked: true,
        lineWidthMinPixels: 2,
        radiusMinPixels: 6,
        radiusMaxPixels: 10,
        pickable: true,
      }),
    ],
    [trackSegmentItems, activeMarkers]
  );

  const toggleSatellite = (noradId: number) => {
    setVisibleIds((prev) => ({ ...prev, [noradId]: prev[noradId] === false }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-400" />
            Satellite Mission &amp; SGP4 Propagation Lab
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real SGP4 orbital propagation with antimeridian-split ground tracks, geodetic sensor footprints, and dual 2D/3D observatories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs ${
                viewMode === '2d' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400'
              }`}
            >
              <Map className="w-3.5 h-3.5" /> 2D Ground Track Observatory
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs ${
                viewMode === '3d' ? 'bg-violet-500/20 text-violet-200' : 'text-slate-400'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" /> 3D Orbital Observatory
            </button>
          </div>
          {[60, 90, 150].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDuration(m)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono ${
                duration === m
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {m}m
            </button>
          ))}
          <button
            type="button"
            onClick={() => load(duration)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Propagate
          </button>
        </div>
      </div>

      {loading && <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Propagating SGP4 trajectories...</div>}
      {!loading && error && <div className="glass-panel rounded-xl p-4 text-xs text-rose-300">{error}</div>}

      {!loading && data && (
        <>
          <div className="glass-panel rounded-xl p-4 text-xs flex flex-wrap justify-between gap-2 border-cyan-500/30">
            <div>
              Engine: <span className="font-mono text-cyan-300">{data.propagation_engine}</span> · Source:{' '}
              <span className="text-slate-200">{data.source}</span>
            </div>
            <div className="font-mono text-amber-300">
              Provenance: {data.provenance === 'live_celestrak_tle' ? 'REAL OBSERVATION (CelesTrak TLE + SGP4)' : 'HISTORICAL / CACHED TLE + SGP4 PROPAGATION'}
            </div>
          </div>

          {/* Visibility controls + Playback + Legend */}
          <div className="glass-panel rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {satellites.map((sat) => {
                  const visible = visibleIds[sat.norad_id] !== false;
                  return (
                    <button
                      key={sat.norad_id}
                      type="button"
                      onClick={() => toggleSatellite(sat.norad_id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                        visible
                          ? 'bg-slate-900 border-slate-700 text-slate-100'
                          : 'bg-slate-950 border-slate-800/60 text-slate-500'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: sat.color || '#22d3ee', opacity: visible ? 1 : 0.3 }}
                      />
                      <span>{sat.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">#{sat.norad_id}</span>
                      {visible ? <Eye className="w-3 h-3 text-cyan-300" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex(0);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-slate-300"
                >
                  <RotateCcw className="w-3 h-3" /> t+0m
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, maxSteps)}
                  value={stepIndex}
                  onChange={(e) => setStepIndex(Number(e.target.value))}
                  aria-label="Orbital playback step"
                  className="w-28 accent-cyan-400"
                />
                <span className="font-mono text-cyan-300">
                  t+{activeMarkers[0]?.timestamp ? stepIndex * (data.step_minutes || 3) : 0}m
                </span>
              </div>
            </div>

            {viewMode === '2d' ? (
              <div className="space-y-2">
                <div
                  className="relative h-80 rounded-lg overflow-hidden border border-slate-800 bg-[#040916]"
                  data-testid="satellite-2d-observatory"
                >
                  <ModuleErrorBoundary moduleName="2D Ground Track Observatory">
                    <DeckGL
                      initialViewState={{ longitude: 0, latitude: 15, zoom: 0.75 }}
                      controller
                      layers={layers}
                      onHover={(info) => {
                        const obj = info.object as any;
                        if (!obj) {
                          setHoverInfo(null);
                          return;
                        }
                        if (obj.norad_id) {
                          setHoverInfo(
                            `${obj.name} (NORAD ${obj.norad_id})` +
                              (obj.lat !== undefined
                                ? ` · ${obj.lat}°, ${obj.lon}° · Alt ${obj.alt_km} km · Footprint ${obj.footprint_radius_km} km`
                                : ' · SGP4 Ground Track')
                          );
                        } else if (info.coordinate) {
                          setHoverInfo(
                            `Cursor: ${info.coordinate[1].toFixed(2)}° lat, ${info.coordinate[0].toFixed(2)}° lon`
                          );
                        }
                      }}
                      getTooltip={({ object }: { object?: any }) =>
                        object?.norad_id
                          ? {
                              text:
                                object.lat !== undefined
                                  ? `${object.name} (NORAD ${object.norad_id})\nLat: ${object.lat}° | Lon: ${object.lon}°\nAlt: ${object.alt_km} km | Speed: ${object.speed_kms} km/s\nFootprint: ${object.footprint_radius_km} km`
                                  : `${object.name} (NORAD ${object.norad_id}) Ground Track`,
                            }
                          : null
                      }
                      style={{ width: '100%', height: '100%' }}
                    />
                  </ModuleErrorBoundary>
                  {hoverInfo && (
                    <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-slate-950/90 border border-cyan-500/40 text-[11px] font-mono text-cyan-200 pointer-events-none">
                      {hoverInfo}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Legend: Colored lines = independent antimeridian-split SGP4 tracks · White tip = forward velocity vector · Shaded ring = calculated horizon footprint · Solid dot = satellite position</span>
                  <span>{data.footprint_assumption}</span>
                </div>
              </div>
            ) : (
              <ModuleErrorBoundary moduleName="3D Orbital Observatory">
                <Suspense fallback={<div className="h-[380px] flex items-center justify-center text-xs text-cyan-300">Loading Cesium 3D Orbital Observatory...</div>}>
                  <Sgp4CesiumObservatory
                    satellites={satellites}
                    visibleIds={visibleIds}
                    stepIndex={stepIndex}
                    selectedNoradId={selectedNoradId}
                    onSelectSatellite={setSelectedNoradId}
                  />
                </Suspense>
              </ModuleErrorBoundary>
            )}
          </div>

          <div className="glass-panel rounded-xl p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Satellite</th>
                  <th className="py-2 pr-3">NORAD ID</th>
                  <th className="py-2 pr-3">Inclination</th>
                  <th className="py-2 pr-3">Lat / Lon</th>
                  <th className="py-2 pr-3">Altitude</th>
                  <th className="py-2 pr-3">Speed</th>
                  <th className="py-2">Footprint Radius</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {activeMarkers.map((s) => (
                  <tr key={s.norad_id}>
                    <td className="py-2 pr-3 font-medium text-slate-100 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </td>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{s.norad_id}</td>
                    <td className="py-2 pr-3 font-mono text-slate-300">
                      {satellites.find((sat) => sat.norad_id === s.norad_id)?.inclination_deg}°
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-300">
                      {s.lat}°, {s.lon}°
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-200">{s.alt_km} km</td>
                    <td className="py-2 pr-3 font-mono text-slate-300">{s.speed_kms} km/s</td>
                    <td className="py-2 font-mono text-violet-300">{s.footprint_radius_km} km</td>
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
