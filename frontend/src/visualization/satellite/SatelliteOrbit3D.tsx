import React, { useEffect, useRef, useState } from 'react';
import {
  Cartesian3,
  ClockRange,
  Color,
  GridImageryProvider,
  ImageryLayer,
  JulianDate,
  LagrangePolynomialApproximation,
  Math as CesiumMath,
  SampledPositionProperty,
  Viewer,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { AlertTriangle, Clock, Pause, Play, Radio, RotateCcw } from 'lucide-react';
import { SAMPLE_SATELLITES, type SampleSatelliteSpec } from '../data/sampleData';
import {
  createCesiumImageryProvider,
  createKeylessTerrainProvider,
  getDefaultImageryLayerId,
} from '../earth/cesiumConfig';

const SIM_DURATION_SECONDS = 7200; // 2 hours sample window
const SPEED_OPTIONS = [1, 10, 60, 300];
const EARTH_RADIUS_KM = 6371;

function computeOrbitCartesian(
  sat: SampleSatelliteSpec,
  elapsedSeconds: number
): Cartesian3 {
  const radiusM = (EARTH_RADIUS_KM + sat.altitudeKm) * 1000;
  const periodSec = sat.periodMinutes * 60;
  const meanAnomaly = (elapsedSeconds / periodSec) * Math.PI * 2;
  const inc = CesiumMath.toRadians(sat.inclinationDeg);
  const raan = CesiumMath.toRadians(sat.raanDeg);

  // Orbital plane coordinates
  const xOrb = radiusM * Math.cos(meanAnomaly);
  const yOrb = radiusM * Math.sin(meanAnomaly);

  // Rotate by inclination around X, then RAAN around Z (ECI-like)
  const xEci = xOrb * Math.cos(raan) - yOrb * Math.cos(inc) * Math.sin(raan);
  const yEci = xOrb * Math.sin(raan) + yOrb * Math.cos(inc) * Math.cos(raan);
  const zEci = yOrb * Math.sin(inc);

  return new Cartesian3(xEci, yEci, zEci);
}

export const SatelliteOrbit3D: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const startJulianRef = useRef<JulianDate | null>(null);

  const [selectedSat, setSelectedSat] = useState<SampleSatelliteSpec>(SAMPLE_SATELLITES[0]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [imageryNotice, setImageryNotice] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let viewer: Viewer | null = null;
    let tickUnsubscribe: (() => void) | null = null;
    let cancelled = false;

    try {
      viewer = new Viewer(container, {
        baseLayer: false,
        terrainProvider: createKeylessTerrainProvider(),
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        animation: false,
        timeline: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        creditContainer: document.createElement('div'),
      });

      createCesiumImageryProvider(getDefaultImageryLayerId()).then(({ provider, warning }) => {
        if (cancelled || !viewer || viewer.isDestroyed()) return;
        if (warning) setImageryNotice(warning);
        let tileFailures = 0;
        provider.errorEvent.addEventListener(() => {
          tileFailures += 1;
          if (tileFailures >= 3 && viewer && !viewer.isDestroyed()) {
            viewer.imageryLayers.removeAll();
            viewer.imageryLayers.add(
              new ImageryLayer(
                new GridImageryProvider({
                  color: Color.CYAN.withAlpha(0.45),
                  backgroundColor: Color.fromCssColorString('#061022'),
                })
              )
            );
            setImageryNotice('External tile provider unavailable; using offline Cesium Grid fallback.');
          }
        });
        viewer.imageryLayers.removeAll();
        viewer.imageryLayers.add(new ImageryLayer(provider));
      });

      viewer.scene.backgroundColor = Color.fromCssColorString('#040711');
      viewer.scene.globe.baseColor = Color.fromCssColorString('#061022');

      const start = JulianDate.fromIso8601('2026-01-01T00:00:00Z');
      const stop = JulianDate.addSeconds(start, SIM_DURATION_SECONDS, new JulianDate());
      startJulianRef.current = start;

      viewer.clock.startTime = start.clone();
      viewer.clock.stopTime = stop.clone();
      viewer.clock.currentTime = start.clone();
      viewer.clock.clockRange = ClockRange.LOOP_STOP;
      viewer.clock.multiplier = 60;
      viewer.clock.shouldAnimate = true;

      SAMPLE_SATELLITES.forEach((sat) => {
        const positionProp = new SampledPositionProperty();
        positionProp.setInterpolationOptions({
          interpolationDegree: 3,
          interpolationAlgorithm: LagrangePolynomialApproximation,
        });

        for (let t = 0; t <= SIM_DURATION_SECONDS; t += 120) {
          const sampleTime = JulianDate.addSeconds(start, t, new JulianDate());
          positionProp.addSample(sampleTime, computeOrbitCartesian(sat, t));
        }

        const satColor = Color.fromCssColorString(sat.color);
        viewer?.entities.add({
          id: sat.id,
          name: sat.name,
          position: positionProp,
          point: {
            pixelSize: 10,
            color: satColor,
            outlineColor: Color.WHITE,
            outlineWidth: 1.5,
          },
          label: {
            text: sat.name,
            font: '11px Inter, sans-serif',
            fillColor: Color.WHITE,
            showBackground: true,
            backgroundColor: Color.fromCssColorString('#070c1c').withAlpha(0.8),
            pixelOffset: new Cartesian3(0, -18, 0) as unknown as undefined,
          },
          path: {
            resolution: 120,
            width: 2,
            material: satColor.withAlpha(0.75),
            leadTime: sat.periodMinutes * 60 * 0.5,
            trailTime: sat.periodMinutes * 60 * 0.5,
          },
        });
      });

      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(20, 20, 19_500_000),
      });

      tickUnsubscribe = viewer.clock.onTick.addEventListener((clock) => {
        if (!startJulianRef.current) return;
        const diff = JulianDate.secondsDifference(clock.currentTime, startJulianRef.current);
        setElapsedSec(Math.max(0, Math.min(SIM_DURATION_SECONDS, Math.round(diff))));
      });

      viewerRef.current = viewer;
      setInitError(null);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Failed to initialize CesiumJS Satellite Orbit view');
    }

    return () => {
      cancelled = true;
      tickUnsubscribe?.();
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.clock.shouldAnimate = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.clock.multiplier = speedMultiplier;
  }, [speedMultiplier]);

  const handleScrub = (seconds: number) => {
    setElapsedSec(seconds);
    const viewer = viewerRef.current;
    const start = startJulianRef.current;
    if (!viewer || viewer.isDestroyed() || !start) return;
    viewer.clock.currentTime = JulianDate.addSeconds(start, seconds, new JulianDate());
  };

  const focusSatellite = (sat: SampleSatelliteSpec) => {
    setSelectedSat(sat);
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const entity = viewer.entities.getById(sat.id);
    if (entity) {
      viewer.trackedEntity = entity;
    }
  };

  const resetCamera = () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.trackedEntity = undefined;
    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(20, 20, 19_500_000),
      duration: 1.0,
    });
  };

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `T+${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      <div className="lg:col-span-9 flex flex-col gap-3">
        <div
          className={`relative rounded-xl overflow-hidden border border-blue-500/20 bg-[#040711] ${
            compact ? 'h-[330px] min-h-[300px]' : 'min-h-[440px] h-[480px]'
          }`}
        >
          {initError ? (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
              <AlertTriangle className="w-10 h-10 text-amber-400 mb-3" />
              <p className="text-sm text-slate-200">{initError}</p>
            </div>
          ) : (
            <div ref={containerRef} className="w-full h-full" data-testid="cesium-satellite-container" />
          )}

          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
            <span className="px-2.5 py-1 rounded-md bg-slate-950/85 border border-blue-500/35 text-[11px] font-medium text-blue-300 backdrop-blur">
              CesiumJS Orbital Propagator
            </span>
            <span className="px-2.5 py-1 rounded-md bg-amber-950/75 border border-amber-500/35 text-[11px] text-amber-200 backdrop-blur">
              Sample Orbital Data (Not Live TLE Tracking)
            </span>
          </div>

          {imageryNotice && (
            <div className="absolute bottom-3 left-3 right-3 z-10 px-3 py-1.5 rounded bg-amber-950/85 border border-amber-500/40 text-xs text-amber-200">
              {imageryNotice}
            </div>
          )}
        </div>

        {/* Clean Timeline & Playback Controls */}
        <div className="glass-panel rounded-xl px-4 py-3 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-medium text-cyan-200 transition"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={resetCamera}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Global View
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeedMultiplier(spd)}
                className={`px-2 py-1 rounded text-[11px] font-mono transition ${
                  speedMultiplier === spd
                    ? 'bg-violet-500/25 border border-violet-400/60 text-violet-200'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-[180px] flex items-center gap-3">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="range"
              min={0}
              max={SIM_DURATION_SECONDS}
              step={30}
              value={elapsedSec}
              onChange={(e) => handleScrub(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-400"
              aria-label="Orbital Simulation Timeline"
            />
            <span className="font-mono text-xs text-cyan-300 w-24 text-right shrink-0">
              {formatTime(elapsedSec)}
            </span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-3 flex flex-col gap-3">
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300 mb-3">
            <Radio className="w-4 h-4" />
            Sample Satellites
          </div>
          <div className="space-y-2">
            {SAMPLE_SATELLITES.map((sat) => (
              <button
                key={sat.id}
                type="button"
                onClick={() => focusSatellite(sat)}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition ${
                  selectedSat.id === sat.id
                    ? 'bg-blue-500/15 border-blue-400/60 text-blue-100'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: sat.color }}
                    />
                    {sat.name}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{sat.orbitType}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Alt: {sat.altitudeKm} km · Inc: {sat.inclinationDeg}°
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
            Selected Orbit Parameters
          </div>
          <div className="text-sm font-semibold text-slate-100 mb-2">{selectedSat.name}</div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Orbit Regime</span>
              <span className="font-mono text-slate-200">{selectedSat.orbitType}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Altitude</span>
              <span className="font-mono text-slate-200">{selectedSat.altitudeKm} km</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Inclination</span>
              <span className="font-mono text-slate-200">{selectedSat.inclinationDeg}°</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Orbital Period</span>
              <span className="font-mono text-slate-200">{selectedSat.periodMinutes} min</span>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-amber-200/80 bg-amber-950/40 border border-amber-500/25 rounded-lg p-2">
            {selectedSat.description}
          </p>
        </div>
      </div>
    </div>
  );
};
