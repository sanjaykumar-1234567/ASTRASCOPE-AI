import React, { useEffect, useRef, useState } from 'react';
import {
  Cartesian3,
  Color,
  EllipseGraphics,
  GridImageryProvider,
  ImageryLayer,
  Math as CesiumMath,
  Viewer,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { AlertTriangle, Focus } from 'lucide-react';
import {
  createCesiumImageryProvider,
  createKeylessTerrainProvider,
  getDefaultImageryLayerId,
} from '../earth/cesiumConfig';

export interface Sgp4TrackPoint {
  minute_offset: number;
  timestamp: string;
  lat: number;
  lon: number;
  alt_km: number;
  speed_kms: number;
  footprint_radius_km: number;
}

export interface Sgp4SatelliteData {
  name: string;
  norad_id: number;
  color?: string;
  inclination_deg: number;
  current_position: Sgp4TrackPoint;
  footprint_polygon?: [number, number][];
  ground_track: Sgp4TrackPoint[];
  ground_track_segments?: [number, number][][];
}

interface Sgp4CesiumObservatoryProps {
  satellites: Sgp4SatelliteData[];
  visibleIds: Record<number, boolean>;
  stepIndex: number;
  selectedNoradId: number | null;
  onSelectSatellite: (noradId: number) => void;
}

export const Sgp4CesiumObservatory: React.FC<Sgp4CesiumObservatoryProps> = ({
  satellites,
  visibleIds,
  stepIndex,
  selectedNoradId,
  onSelectSatellite,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const [imageryNotice, setImageryNotice] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let viewer: Viewer | null = null;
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
            setImageryNotice('Tile service unavailable; using offline Cesium Grid fallback.');
          }
        });
        viewer.imageryLayers.removeAll();
        viewer.imageryLayers.add(new ImageryLayer(provider));
      });

      viewer.scene.backgroundColor = Color.fromCssColorString('#040711');
      viewer.scene.globe.baseColor = Color.fromCssColorString('#061022');
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(10, 20, 21000000),
      });
      viewerRef.current = viewer;
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Failed to initialize Cesium 3D Orbital Observatory');
    }

    return () => {
      cancelled = true;
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    viewer.entities.removeAll();

    satellites.forEach((sat) => {
      if (visibleIds[sat.norad_id] === false) return;
      const satColor = Color.fromCssColorString(sat.color || '#22d3ee');
      const idx = Math.min(stepIndex, Math.max(0, sat.ground_track.length - 1));
      const activePt = sat.ground_track[idx] || sat.current_position;

      // 3D Orbital Path at SGP4 altitude
      const orbitPositions = sat.ground_track.map((pt) =>
        Cartesian3.fromDegrees(pt.lon, pt.lat, pt.alt_km * 1000)
      );
      if (orbitPositions.length >= 2) {
        viewer.entities.add({
          id: `orbit-3d-${sat.norad_id}`,
          polyline: {
            positions: orbitPositions,
            width: sat.norad_id === selectedNoradId ? 3 : 1.8,
            material: satColor.withAlpha(0.85),
          },
        });
      }

      // Ground-track segments on surface (antimeridian-split)
      (sat.ground_track_segments || []).forEach((seg, segIdx) => {
        if (seg.length < 2) return;
        viewer.entities.add({
          id: `ground-${sat.norad_id}-${segIdx}`,
          polyline: {
            positions: seg.map(([lon, lat]) => Cartesian3.fromDegrees(lon, lat, 15000)),
            width: 1.3,
            material: satColor.withAlpha(0.4),
          },
        });
      });

      // Satellite 3D marker
      viewer.entities.add({
        id: `sat-${sat.norad_id}`,
        name: sat.name,
        position: Cartesian3.fromDegrees(activePt.lon, activePt.lat, activePt.alt_km * 1000),
        point: {
          pixelSize: sat.norad_id === selectedNoradId ? 12 : 9,
          color: satColor,
          outlineColor: Color.WHITE,
          outlineWidth: 1.5,
        },
        label: {
          text: `${sat.name} (${sat.norad_id})`,
          font: '11px Inter, sans-serif',
          fillColor: Color.WHITE,
          showBackground: true,
          backgroundColor: Color.fromCssColorString('rgba(4,7,17,0.85)'),
          pixelOffset: new Cartesian3(0, -18, 0) as never,
        },
      });

      // Surface footprint ellipse at activePt
      viewer.entities.add({
        id: `footprint-${sat.norad_id}`,
        position: Cartesian3.fromDegrees(activePt.lon, activePt.lat, 0),
        ellipse: new EllipseGraphics({
          semiMajorAxis: activePt.footprint_radius_km * 1000,
          semiMinorAxis: activePt.footprint_radius_km * 1000,
          material: satColor.withAlpha(0.16),
          outline: true,
          outlineColor: satColor.withAlpha(0.7),
          height: 5000,
        }),
      });
    });
  }, [satellites, visibleIds, stepIndex, selectedNoradId]);

  const handleFocusSelected = () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const sat = satellites.find((s) => s.norad_id === selectedNoradId) || satellites[0];
    if (!sat) return;
    const idx = Math.min(stepIndex, Math.max(0, sat.ground_track.length - 1));
    const pt = sat.ground_track[idx] || sat.current_position;
    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(pt.lon, pt.lat, Math.max(6000000, pt.alt_km * 1000 + 6000000)),
      orientation: {
        heading: CesiumMath.toRadians(0),
        pitch: CesiumMath.toRadians(-90),
        roll: 0,
      },
      duration: 1.0,
    });
  };

  if (initError) {
    return (
      <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4" />
        <span>{initError}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {satellites.map((sat) => (
            <button
              key={sat.norad_id}
              type="button"
              onClick={() => onSelectSatellite(sat.norad_id)}
              className={`px-2.5 py-1 rounded border text-[11px] font-mono ${
                selectedNoradId === sat.norad_id
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {sat.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleFocusSelected}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[11px]"
        >
          <Focus className="w-3.5 h-3.5" /> Focus Selected
        </button>
      </div>
      {imageryNotice && <div className="text-[11px] text-amber-300">{imageryNotice}</div>}
      <div
        ref={containerRef}
        data-testid="sgp4-cesium-container"
        className="w-full h-[380px] rounded-lg overflow-hidden border border-slate-800 bg-[#040711]"
      />
    </div>
  );
};
