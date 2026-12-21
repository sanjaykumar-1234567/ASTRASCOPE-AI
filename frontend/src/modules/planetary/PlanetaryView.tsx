import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowRight, Globe2, Maximize2, Minimize2, Satellite, Sparkles } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import {
  astrascopeApi,
  type PlanetaryPrediction,
  type PlanetarySample,
} from '../../services/api';
import type { DatasetItem, ModelItem, NavSection } from '../../types/platform';

const EarthGlobe3D = lazy(() =>
  import('../../visualization/earth/EarthGlobe3D').then((m) => ({ default: m.EarthGlobe3D }))
);
const SatelliteOrbit3D = lazy(() =>
  import('../../visualization/satellite/SatelliteOrbit3D').then((m) => ({ default: m.SatelliteOrbit3D }))
);

interface PlanetaryViewProps {
  datasets: DatasetItem[];
  models: ModelItem[];
  onNavigate?: (section: NavSection) => void;
}

export const PlanetaryView: React.FC<PlanetaryViewProps> = ({ datasets, models, onNavigate }) => {
  const [mode, setMode] = useState<'earth' | 'satellite'>('earth');
  const [expanded3D, setExpanded3D] = useState(false);
  const [samples, setSamples] = useState<PlanetarySample[]>([]);
  const [prediction, setPrediction] = useState<PlanetaryPrediction | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predError, setPredError] = useState<string | null>(null);
  const [geoRasters, setGeoRasters] = useState<any[]>([]);
  const [segStatus, setSegStatus] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    astrascopeApi
      .getDatasetSamplesV2('eurosat-rgb', 6)
      .then((res) => {
        const list = res.samples || [];
        setSamples(list);
        if (list.length > 0) {
          runInference(list[0].filepath);
        }
      })
      .catch(() => setSamples([]));
    astrascopeApi
      .getGeospatialRastersV3()
      .then((res) => setGeoRasters(res.items || []))
      .catch(() => setGeoRasters([]));
    astrascopeApi
      .getSegmentationStatusV3()
      .then(setSegStatus)
      .catch(() => setSegStatus(null));
  }, []);

  const runInference = async (filepath: string) => {
    setPredicting(true);
    setPredError(null);
    try {
      const pred = await astrascopeApi.predictPlanetaryV2(filepath);
      setPrediction(pred);
    } catch (err) {
      setPredError(err instanceof Error ? err.message : 'Inference failed');
    } finally {
      setPredicting(false);
    }
  };

  const planetaryDatasets = datasets.filter((d) => d.domain === 'planetary');
  const planetaryModels = models.filter((m) => m.domain === 'planetary');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-cyan-400" />
            Planetary Intelligence
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Earth Digital Twin, EuroSAT real-time Grad-CAM inference, GeoTIFF &amp; segmentation readiness.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setExpanded3D((e) => !e)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            {expanded3D ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {expanded3D ? 'Compact 3D' : 'Expand 3D'}
          </button>
          <button
            type="button"
            onClick={() => setMode('earth')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              mode === 'earth'
                ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            3D Earth Globe
          </button>
          <button
            type="button"
            onClick={() => setMode('satellite')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              mode === 'satellite'
                ? 'bg-blue-500/15 border-blue-400/60 text-blue-200'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Satellite className="w-3.5 h-3.5" />
            Satellite Orbits
          </button>
        </div>
      </div>

      {/* Above-the-fold Planetary ML/DL Summary & Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="glass-panel rounded-xl p-3.5 border-cyan-500/30">
          <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">EuroSAT Land-Cover Models</div>
          <div className="text-sm font-bold text-white mt-0.5">Patch-ViT (66.0%) · ResNet-18 · CNN · XGB</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            27,000 Sentinel-2 RGB patches · {planetaryDatasets.length} datasets · {planetaryModels.length} models
          </div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 border-amber-500/30">
          <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">Segmentation &amp; GeoTIFF</div>
          <div className="text-sm font-bold text-white mt-0.5">{segStatus?.status || 'checking...'} ({geoRasters.length} rasters)</div>
          <div className="text-[11px] text-slate-400 mt-0.5">U-Net gated until pixel masks are supplied</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5 flex flex-col justify-between">
          <div className="text-[10px] uppercase tracking-wider text-violet-300 font-semibold">Geospatial &amp; Mission Labs</div>
          <div className="flex flex-wrap gap-2 mt-1.5">
            {onNavigate && (
              <>
                <button type="button" onClick={() => onNavigate('geospatial-dl')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30">
                  Geospatial DL <ArrowRight className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => onNavigate('disaster-intelligence')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700">
                  Disaster Indices <ArrowRight className="w-3 h-3" />
                </button>
                <button type="button" onClick={() => onNavigate('satellite-missions')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700">
                  SGP4 Tracks <ArrowRight className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Real EuroSAT Inference + Lazy-Loaded 3D Globe side-by-side / compact */}
      <div className={expanded3D ? '' : 'max-h-[340px] overflow-hidden rounded-xl'}>
        <ModuleErrorBoundary moduleName={mode === 'earth' ? '3D Earth Globe' : 'Satellite Orbits'}>
          <Suspense fallback={<div className="glass-panel rounded-xl h-[320px] flex items-center justify-center text-xs text-cyan-300 animate-pulse">Loading Cesium 3D Earth Engine...</div>}>
            {mode === 'earth' ? <EarthGlobe3D /> : <SatelliteOrbit3D />}
          </Suspense>
        </ModuleErrorBoundary>
      </div>

      {/* Phase 2: Real EuroSAT Land-Use Inference + Grad-CAM */}
      <div className="glass-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              EuroSAT Land-Use Classification &amp; Grad-CAM Inference
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select a real Sentinel-2 RGB patch to run trained PyTorch inference. Note: EuroSAT RGB patches are not georeferenced with lat/lon coordinates, so coordinates are not fabricated on the CesiumJS globe.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {samples.map((s) => (
              <button
                key={s.filepath}
                type="button"
                onClick={() => runInference(s.filepath)}
                className={`rounded-lg p-1.5 border text-left transition ${
                  prediction?.filepath === s.filepath
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                }`}
              >
                <img src={s.image_data_uri} alt={s.class_name} className="w-full aspect-square rounded object-cover" />
                <div className="text-[10px] text-slate-300 mt-1 truncate">{s.class_name}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-xl bg-slate-900/70 border border-slate-800 p-4 text-xs">
            {predicting ? (
              <div className="text-cyan-300">Running PyTorch inference &amp; Grad-CAM...</div>
            ) : predError ? (
              <div className="text-rose-300">{predError}</div>
            ) : prediction ? (
              <div className="flex items-center gap-4">
                <img
                  src={prediction.gradcam_data_uri}
                  alt="Grad-CAM"
                  className="w-24 h-24 rounded-lg border border-slate-700 object-cover shrink-0"
                />
                <div className="space-y-1">
                  <div className="font-semibold text-white">
                    Predicted: <span className="text-cyan-300">{prediction.predicted_class}</span>
                  </div>
                  <div className="font-mono text-slate-300">
                    Confidence: {(prediction.confidence * 100).toFixed(2)}%
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Top-3: {prediction.top_predictions.map((p) => `${p.class_name} (${(p.confidence * 100).toFixed(1)}%)`).join(', ')}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-slate-400">Click any EuroSAT patch to run real model inference.</div>
            )}
          </div>
        </div>
      </div>

      {/* Phase 3: Geospatial GeoTIFF & Segmentation Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel rounded-xl p-4 text-xs">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-2">
            Geospatial GeoTIFF Observatory ({geoRasters.length} raster(s))
          </h3>
          {geoRasters.length === 0 ? (
            <p className="text-slate-400">
              No GeoTIFF rasters placed in <code>data/raw/planetary/geospatial/</code>. Place georeferenced Sentinel-2 GeoTIFFs there to inspect CRS, bounds, and bi-temporal change.
            </p>
          ) : (
            geoRasters.map((r) => (
              <div key={r.filename} className="p-2 rounded bg-slate-900/70 border border-slate-800 mb-2">
                <div className="font-medium text-slate-100">{r.filename} ({r.crs})</div>
                <div className="text-[11px] text-slate-400">{r.width}×{r.height} · {r.bands} bands</div>
              </div>
            ))
          )}
        </div>

        <div className="glass-panel rounded-xl p-4 text-xs">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
            Land-Cover Semantic Segmentation (U-Net)
          </h3>
          <div className="font-medium text-amber-200 mb-1">
            Status: {segStatus?.status || 'checking...'}
          </div>
          <p className="text-slate-400">{segStatus?.scientific_note}</p>
        </div>
      </div>
    </div>
  );
};
