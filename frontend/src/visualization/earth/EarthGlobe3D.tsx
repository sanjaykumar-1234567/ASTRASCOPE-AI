import React, { useEffect, useRef, useState } from 'react';
import {
  Cartesian3,
  Cartographic,
  Color,
  ImageryLayer,
  Math as CesiumMath,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Viewer,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { AlertTriangle, Compass, Layers, Loader2, MapPin, RotateCcw } from 'lucide-react';
import { EARTH_REFERENCE_SITES, type EarthSite } from '../data/sampleData';
import {
  createCesiumImageryProvider,
  createKeylessTerrainProvider,
  getConfiguredIonToken,
  getDefaultImageryLayerId,
  IMAGERY_LAYER_OPTIONS,
  type ImageryLayerId,
} from './cesiumConfig';

interface SelectedCoords {
  lat: number;
  lon: number;
  label: string;
}

export const EarthGlobe3D: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const [activeLayer, setActiveLayer] = useState<ImageryLayerId>(getDefaultImageryLayerId);
  const [imageryWarning, setImageryWarning] = useState<string | null>(null);
  const [tilesLoading, setTilesLoading] = useState(true);
  const [selectedCoords, setSelectedCoords] = useState<SelectedCoords>({
    lat: 19.5362,
    lon: -155.5763,
    label: 'Mauna Loa Atmospheric Observatory',
  });
  const [initError, setInitError] = useState<string | null>(null);

  const hasIonToken = Boolean(getConfiguredIonToken());
  const activeOption = IMAGERY_LAYER_OPTIONS.find((l) => l.id === activeLayer) || IMAGERY_LAYER_OPTIONS[0];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let viewer: Viewer | null = null;
    let handler: ScreenSpaceEventHandler | null = null;
    let unsubTileProgress: (() => void) | null = null;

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

      viewer.scene.globe.baseColor = Color.fromCssColorString('#071226');
      viewer.scene.backgroundColor = Color.fromCssColorString('#040711');

      unsubTileProgress = viewer.scene.globe.tileLoadProgressEvent.addEventListener((remaining) => {
        setTilesLoading(remaining > 0);
      });

      EARTH_REFERENCE_SITES.forEach((site) => {
        viewer?.entities.add({
          id: site.id,
          name: site.name,
          position: Cartesian3.fromDegrees(site.lon, site.lat, 5000),
          point: {
            pixelSize: 9,
            color: Color.CYAN,
            outlineColor: Color.fromCssColorString('#040711'),
            outlineWidth: 2,
          },
          label: {
            text: site.name,
            font: '11px Inter, sans-serif',
            fillColor: Color.WHITE,
            outlineColor: Color.BLACK,
            outlineWidth: 2,
            pixelOffset: new Cartesian3(0, -16, 0) as unknown as undefined,
            showBackground: true,
            backgroundColor: Color.fromCssColorString('#070c1c').withAlpha(0.75),
          },
        });
      });

      handler = new ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((movement: { position: { x: number; y: number } }) => {
        if (!viewer) return;
        const cartesian = viewer.camera.pickEllipsoid(
          movement.position as unknown as Parameters<typeof viewer.camera.pickEllipsoid>[0],
          viewer.scene.globe.ellipsoid
        );
        if (cartesian) {
          const cartographic = Cartographic.fromCartesian(cartesian);
          const lat = Number(CesiumMath.toDegrees(cartographic.latitude).toFixed(4));
          const lon = Number(CesiumMath.toDegrees(cartographic.longitude).toFixed(4));
          setSelectedCoords({ lat, lon, label: 'Picked Globe Coordinate' });
        }
      }, ScreenSpaceEventType.LEFT_CLICK);

      viewerRef.current = viewer;
      setInitError(null);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Failed to initialize CesiumJS 3D Earth');
    }

    return () => {
      unsubTileProgress?.();
      handler?.destroy();
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    let cancelled = false;
    setTilesLoading(true);

    createCesiumImageryProvider(activeLayer)
      .then(({ provider, effectiveId, warning }) => {
        if (cancelled || viewer.isDestroyed()) return;
        if (warning) {
          setImageryWarning(warning);
        } else if (effectiveId === activeLayer) {
          setImageryWarning(null);
        }
        if (effectiveId !== activeLayer) {
          setActiveLayer(effectiveId);
        }

        let errorCount = 0;
        provider.errorEvent.addEventListener(() => {
          errorCount += 1;
          if (errorCount >= 3 && effectiveId !== 'grid') {
            setImageryWarning(
              `External imagery tiles (${effectiveId}) could not be reached. Switched to offline coordinate grid fallback.`
            );
            setActiveLayer('grid');
          }
        });

        viewer.imageryLayers.removeAll();
        viewer.imageryLayers.add(new ImageryLayer(provider));
      })
      .catch((err) => {
        if (cancelled) return;
        setImageryWarning(
          `Imagery provider error: ${err instanceof Error ? err.message : 'unknown'}. Using offline grid.`
        );
        if (activeLayer !== 'grid') setActiveLayer('grid');
      });

    return () => {
      cancelled = true;
    };
  }, [activeLayer]);

  const flyToSite = (site: EarthSite) => {
    setSelectedCoords({ lat: site.lat, lon: site.lon, label: site.name });
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(site.lon, site.lat, 2_200_000),
      duration: 1.4,
    });
  };

  const resetView = () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.camera.flyHome(1.0);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full">
      <div
        className={`lg:col-span-9 relative rounded-xl overflow-hidden border border-cyan-500/20 bg-[#040711] ${
          compact ? 'h-[370px] min-h-[340px]' : 'min-h-[480px] h-[540px]'
        }`}
      >
        {initError ? (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-400 mb-3" />
            <h3 className="text-base font-semibold text-slate-100">WebGL / CesiumJS Initialization Notice</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md">{initError}</p>
          </div>
        ) : (
          <div ref={containerRef} className="w-full h-full" data-testid="cesium-earth-container" />
        )}

        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
          <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-cyan-500/30 text-[11px] font-medium text-cyan-300 backdrop-blur">
            CesiumJS 3D Globe
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-[11px] text-slate-300 backdrop-blur">
            Click globe to sample coordinates
          </span>
          {tilesLoading && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/85 border border-cyan-500/30 text-[11px] text-cyan-200 backdrop-blur">
              <Loader2 className="w-3 h-3 animate-spin" />
              Loading imagery...
            </span>
          )}
        </div>

        <div className="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded bg-slate-950/80 border border-slate-800 text-[10px] text-slate-300 backdrop-blur pointer-events-none">
          {activeOption.attribution} · Cesium Ellipsoid Terrain
        </div>

        {imageryWarning && (
          <div className="absolute bottom-3 left-3 right-56 z-10 flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-950/85 border border-amber-500/40 text-xs text-amber-200 backdrop-blur">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{imageryWarning}</span>
          </div>
        )}
      </div>

      <div className={`lg:col-span-3 flex flex-col gap-3 ${compact ? 'lg:h-[370px] lg:overflow-y-auto pr-0.5' : ''}`}>
        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Layers className="w-4 h-4" />
              Imagery Layer
            </div>
            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-[11px] text-slate-200 transition"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
          <div className="space-y-1.5">
            {IMAGERY_LAYER_OPTIONS.map((layer) => {
              const disabled = layer.requiresIonToken && !hasIonToken;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayer(layer.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition ${
                    activeLayer === layer.id
                      ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                      : disabled
                        ? 'bg-slate-900/40 border-slate-800/60 text-slate-500 hover:border-slate-700'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="font-medium flex items-center justify-between">
                    <span>{layer.label}</span>
                    {disabled && <span className="text-[9px] font-mono text-amber-400">Token Required</span>}
                  </div>
                  <div className="text-[10px] text-slate-400">{layer.attribution}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300 mb-2">
            <Compass className="w-4 h-4" />
            Selected Coordinates
          </div>
          <div className="text-xs font-medium text-slate-100 mb-2">{selectedCoords.label}</div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">LATITUDE</div>
              <div className="text-cyan-300">{selectedCoords.lat.toFixed(4)}°</div>
            </div>
            <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400">LONGITUDE</div>
              <div className="text-cyan-300">{selectedCoords.lon.toFixed(4)}°</div>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
            <MapPin className="w-4 h-4" />
            Reference Sites (Sample)
          </div>
          <div className="space-y-1.5">
            {EARTH_REFERENCE_SITES.map((site) => (
              <button
                key={site.id}
                type="button"
                onClick={() => flyToSite(site)}
                className="w-full text-left px-2.5 py-2 rounded-lg bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 transition"
              >
                <div className="text-xs font-medium text-slate-200">{site.name}</div>
                <div className="text-[10px] text-slate-400">
                  {site.region} · {site.category}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
