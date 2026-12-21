import type {
  DatasetItem,
  ExperimentItem,
  HealthStatus,
  ModelItem,
  PlatformMetadata,
  VisualizationConfigItem,
} from '../types/platform';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  'http://127.0.0.1:8000/api/v1';

const API_V2_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v2');
const API_V3_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v3');
const API_V4_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v4');
const API_V5_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v5');
const API_V6_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v6');
const API_V7_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v7');
const API_V8_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v8');
const API_V9_BASE = API_BASE.replace(/\/api\/v1\/?$/, '/api/v9');
export const BACKEND_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API ${url} returned ${response.status}: ${text}`);
  }
  return (await response.json()) as T;
}

export interface DatasetV2Summary {
  slug: string;
  name: string;
  domain: string;
  source: string;
  official_url: string;
  license: string;
  acquisition_status: string;
  processing_status: string;
  number_of_records: number;
  quality_score: number | null;
  classes: string[];
  manual_instructions: string;
  manifest: Record<string, any> | null;
}

export interface ExperimentRunV2 {
  run_key: string;
  name: string;
  domain: string;
  model_slug: string;
  dataset_slug: string;
  dataset_version: string;
  architecture: string;
  hyperparameters: Record<string, unknown>;
  duration_seconds: number;
  metrics: Record<string, any>;
  checkpoint_path: string;
  reproducibility?: Record<string, unknown>;
  artifacts?: Record<string, any>;
  timestamp: string;
  status: string;
  notes: string;
}

export interface PlanetarySample {
  filepath: string;
  class_name: string;
  label: number;
  image_data_uri: string;
}

export interface PlanetaryPrediction {
  filepath: string;
  predicted_class: string;
  confidence: number;
  top_predictions: { class_name: string; confidence: number }[];
  gradcam_data_uri: string;
  checkpoint: string;
}

export interface AtmosphericReliabilityModel {
  model_slug: string;
  architecture: string;
  duration_seconds: number;
  metrics: {
    mae: number;
    rmse: number;
    r2: number;
    interval_half_width: number;
    empirical_test_coverage: number;
  };
  checkpoint_path: string;
}

export interface AtmosphericReliabilityBenchmark {
  status: string;
  horizon: string;
  eval_sample_hash: string;
  eval_count: number;
  dataset_checksum: string;
  features: string[];
  models: AtmosphericReliabilityModel[];
  series_sample: Record<string, unknown>[];
}

export const astrascopeApi = {
  getHealth: () => fetchJson<HealthStatus>(`${API_BASE}/health`),
  getMetadata: () => fetchJson<PlatformMetadata>(`${API_BASE}/metadata`),
  getDatasets: (domain?: string) =>
    fetchJson<DatasetItem[]>(
      domain ? `${API_BASE}/datasets?domain=${encodeURIComponent(domain)}` : `${API_BASE}/datasets`
    ),
  getModels: (domain?: string) =>
    fetchJson<ModelItem[]>(
      domain ? `${API_BASE}/models?domain=${encodeURIComponent(domain)}` : `${API_BASE}/models`
    ),
  getExperiments: (domain?: string) =>
    fetchJson<ExperimentItem[]>(
      domain
        ? `${API_BASE}/experiments?domain=${encodeURIComponent(domain)}`
        : `${API_BASE}/experiments`
    ),
  getVisualizationConfigs: () =>
    fetchJson<{ items: VisualizationConfigItem[]; note: string }>(
      `${API_BASE}/visualizations/config`
    ),

  // Phase 2 v2 endpoints
  getDatasetsV2: () => fetchJson<DatasetV2Summary[]>(`${API_V2_BASE}/datasets`),
  getDatasetSamplesV2: (slug: string, limit = 12) =>
    fetchJson<{ slug: string; available: boolean; samples: any[]; note?: string }>(
      `${API_V2_BASE}/datasets/${encodeURIComponent(slug)}/samples?limit=${limit}`
    ),
  validateDatasetV2: (slug: string) =>
    fetchJson<Record<string, any>>(`${API_V2_BASE}/datasets/${encodeURIComponent(slug)}/validate`, {
      method: 'POST',
    }),
  processDatasetV2: (slug: string) =>
    fetchJson<Record<string, any>>(`${API_V2_BASE}/datasets/${encodeURIComponent(slug)}/process`, {
      method: 'POST',
    }),
  getExperimentsV2: (domain?: string) =>
    fetchJson<ExperimentRunV2[]>(
      domain
        ? `${API_V2_BASE}/experiments?domain=${encodeURIComponent(domain)}`
        : `${API_V2_BASE}/experiments`
    ),
  getExperimentDetailV2: (runKey: string) =>
    fetchJson<ExperimentRunV2>(`${API_V2_BASE}/experiments/${encodeURIComponent(runKey)}`),
  startTrainJobV2: (payload: {
    domain: string;
    architecture: string;
    epochs?: number;
    max_train?: number;
    max_eval?: number;
  }) =>
    fetchJson<{ job_id: string; status: string }>(`${API_V2_BASE}/jobs/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getTrainJobStatusV2: (jobId: string) =>
    fetchJson<{ job_id: string; status: string; run_key: string | null; error: string | null }>(
      `${API_V2_BASE}/jobs/${encodeURIComponent(jobId)}`
    ),
  predictPlanetaryV2: (filepath: string) =>
    fetchJson<PlanetaryPrediction>(`${API_V2_BASE}/predict/planetary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filepath }),
    }),

  // Phase 3 v3 endpoints
  getGalaxy10StatusV3: () => fetchJson<Record<string, any>>(`${API_V3_BASE}/cosmic/galaxy10/status`),
  getGeospatialRastersV3: () =>
    fetchJson<{ count: number; items: any[]; note: string }>(`${API_V3_BASE}/planetary/geospatial/rasters`),
  getSegmentationStatusV3: () => fetchJson<Record<string, any>>(`${API_V3_BASE}/planetary/segmentation/status`),
  getAtmosphericReliabilityV3: (horizon: 1 | 3 | 6 | number) =>
    fetchJson<AtmosphericReliabilityBenchmark>(
      `${API_V3_BASE}/atmospheric/reliability/benchmark?horizon=${encodeURIComponent(String(horizon))}`
    ),
  getBenchmarkComparisonV3: (domain?: string) =>
    fetchJson<{
      count: number;
      is_controlled_benchmark: boolean;
      comparability_warnings: string[];
      items: any[];
    }>(
      domain
        ? `${API_V3_BASE}/benchmarks/compare?domain=${encodeURIComponent(domain)}`
        : `${API_V3_BASE}/benchmarks/compare`
    ),
  verifyCheckpointV3: (runKey: string) =>
    fetchJson<Record<string, any>>(`${API_V3_BASE}/benchmarks/verify-checkpoint/${encodeURIComponent(runKey)}`),
  getTelemetryHistoryV3: () =>
    fetchJson<{ connected_clients: number; events: any[] }>(`${API_V3_BASE}/telemetry/history`),
  triggerReplayV3: (limit = 12) =>
    fetchJson<Record<string, any>>(`${API_V3_BASE}/telemetry/replay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit, interval_sec: 0.35 }),
    }),

  // Phase 4 v4 endpoints
  getCommandCenterSummaryV4: () =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/command-center/summary`),
  getCosmicDiscoveryV4: (includeExternal = false) =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/cosmic/discovery?include_external=${includeExternal}`),
  getDisasterIntelligenceV4: () =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/planetary/disaster-intelligence`),
  getAtmosphericAnomaliesV4: (zThreshold = 2.5, includeExternal = false) =>
    fetchJson<Record<string, any>>(
      `${API_V4_BASE}/atmospheric/anomalies?z_threshold=${zThreshold}&include_external=${includeExternal}`
    ),
  getSatelliteMissionsV4: (durationMinutes = 90, stepMinutes = 5) =>
    fetchJson<Record<string, any>>(
      `${API_V4_BASE}/satellite/missions?duration_minutes=${durationMinutes}&step_minutes=${stepMinutes}`
    ),
  getCrossDomainGraphV4: () =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/cross-domain/graph`),
  runSimulationV4: (payload: {
    scenario: string;
    wind_speed: number;
    wind_direction_deg: number;
    moisture_or_roughness: number;
    intensity: number;
    steps: number;
  }) =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/simulation/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getExplainabilitySummaryV4: () =>
    fetchJson<Record<string, any>>(`${API_V4_BASE}/explainability/summary`),

  // Phase 5 v5 endpoints (3D Scientific Model Studio & Asset Library)
  getAssetCategoriesV5: () =>
    fetchJson<{ categories: string[]; supported_formats: string[] }>(`${API_V5_BASE}/assets/categories`),
  listAssetsV5: (category?: string, q?: string) => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (q) params.set('q', q);
    const qs = params.toString();
    return fetchJson<any[]>(`${API_V5_BASE}/assets${qs ? `?${qs}` : ''}`);
  },
  uploadAssetV5: async (formData: FormData) => {
    const response = await fetch(`${API_V5_BASE}/assets/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Upload failed (${response.status}): ${text}`);
    }
    return (await response.json()) as Record<string, any>;
  },
  deleteAssetV5: (assetUid: string) =>
    fetchJson<{ deleted: boolean; asset_uid: string }>(
      `${API_V5_BASE}/assets/${encodeURIComponent(assetUid)}`,
      { method: 'DELETE' }
    ),
  revalidateAssetV5: (assetUid: string) =>
    fetchJson<Record<string, any>>(`${API_V5_BASE}/assets/${encodeURIComponent(assetUid)}/validate`, {
      method: 'POST',
    }),
  listScenesV5: () => fetchJson<any[]>(`${API_V5_BASE}/scenes`),
  saveSceneV5: (payload: { name: string; description?: string; config: Record<string, unknown> }) =>
    fetchJson<Record<string, any>>(`${API_V5_BASE}/scenes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  listProceduralConfigsV5: () => fetchJson<any[]>(`${API_V5_BASE}/procedural/configs`),
  saveProceduralConfigV5: (payload: {
    name: string;
    generator_type: string;
    seed: number;
    parameters: Record<string, unknown>;
  }) =>
    fetchJson<Record<string, any>>(`${API_V5_BASE}/procedural/configs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getExternalCatalogV5: () => fetchJson<Record<string, any>>(`${API_V5_BASE}/external/catalog`),

  // Phase 6 endpoints
  getSourcesV6: () => fetchJson<Record<string, any>>(`${API_V6_BASE}/sources`),
  checkSourceV6: (sourceId: string) =>
    fetchJson<Record<string, any>>(`${API_V6_BASE}/sources/${encodeURIComponent(sourceId)}/check`, {
      method: 'POST',
    }),
  getProvenanceV6: (domain?: string) =>
    fetchJson<Record<string, any>>(
      `${API_V6_BASE}/provenance${domain ? `?domain=${encodeURIComponent(domain)}` : ''}`
    ),
  ingestGeojsonV6: async (formData: FormData) => {
    const response = await fetch(`${API_V6_BASE}/geospatial/ingest`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`GeoJSON ingest failed (${response.status}): ${text}`);
    }
    return (await response.json()) as Record<string, any>;
  },
  getGeospatialGeojsonV6: (recordUid: string) =>
    fetchJson<Record<string, any>>(`${API_V6_BASE}/geospatial/geojson/${encodeURIComponent(recordUid)}`),
  ingestOpenMeteoV6: (payload: { latitude: number; longitude: number; location_name: string }) =>
    fetchJson<Record<string, any>>(`${API_V6_BASE}/atmospheric/ingest-openmeteo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getExternalAssetsCatalogV6: () => fetchJson<Record<string, any>>(`${API_V6_BASE}/external-assets/catalog`),
  importExternalAssetV6: (externalId: string) =>
    fetchJson<Record<string, any>>(`${API_V6_BASE}/external-assets/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ external_id: externalId }),
    }),
  getDigitalTwinConfigsV6: (targetModule?: string) =>
    fetchJson<Record<string, any>>(
      `${API_V6_BASE}/digital-twin/configs${
        targetModule ? `?target_module=${encodeURIComponent(targetModule)}` : ''
      }`
    ),
  saveDigitalTwinConfigV6: (payload: {
    name: string;
    target_module: string;
    config: Record<string, unknown>;
  }) =>
    fetchJson<Record<string, any>>(`${API_V6_BASE}/digital-twin/configs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  // Phase 7 endpoints
  getWorkbenchOverviewV7: () => fetchJson<Record<string, any>>(`${API_V7_BASE}/workbench/overview`),
  startTrainingJobV7: (payload: {
    task_name: 'planetary_vit' | 'atmospheric_tcn' | 'atmospheric_transformer';
    epochs?: number;
    horizon?: number;
    max_train?: number;
    max_eval?: number;
    seed?: number;
  }) =>
    fetchJson<Record<string, any>>(`${API_V7_BASE}/workbench/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getTrainingJobStatusV7: (jobUid: string) =>
    fetchJson<Record<string, any>>(`${API_V7_BASE}/workbench/jobs/${encodeURIComponent(jobUid)}`),
  promoteModelV7: (payload: {
    run_key: string;
    stage: 'candidate' | 'staging' | 'production' | 'archived';
    notes?: string;
  }) =>
    fetchJson<Record<string, any>>(`${API_V7_BASE}/workbench/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  compareModelsV7: (domain: string, horizon?: string) =>
    fetchJson<Record<string, any>>(
      `${API_V7_BASE}/workbench/compare?domain=${encodeURIComponent(domain)}${
        horizon ? `&horizon=${encodeURIComponent(horizon)}` : ''
      }`
    ),
  getGeospatialSummaryV7: () => fetchJson<Record<string, any>>(`${API_V7_BASE}/geospatial/summary`),
  getCosmicSummaryV7: (includeSdss = false) =>
    fetchJson<Record<string, any>>(`${API_V7_BASE}/cosmic/summary?include_sdss=${includeSdss}`),
  getAtmosphericSummaryV7: (horizon?: string) =>
    fetchJson<Record<string, any>>(
      `${API_V7_BASE}/atmospheric/summary${horizon ? `?horizon=${encodeURIComponent(horizon)}` : ''}`
    ),
  getAnomalyBenchmarkV7: (contamination = 0.05) =>
    fetchJson<Record<string, any>>(`${API_V7_BASE}/anomalies/benchmark?contamination=${contamination}`),
  getXaiResearchV7: () => fetchJson<Record<string, any>>(`${API_V7_BASE}/explainability/research`),

  // Phase 8 endpoints
  getAtmosphericValidationV8: () =>
    fetchJson<Record<string, any>>(`${API_V8_BASE}/validation/atmospheric`),
  getAnomalyValidationV8: () =>
    fetchJson<Record<string, any>>(`${API_V8_BASE}/validation/anomalies`),
  getPlanetaryVitValidationV8: () =>
    fetchJson<Record<string, any>>(`${API_V8_BASE}/validation/planetary-vit`),
  getPublicationExperimentV8: (runKey: string) =>
    fetchJson<Record<string, any>>(`${API_V8_BASE}/publication/experiment/${encodeURIComponent(runKey)}`),
  getPublicationExportUrlV8: (runKey: string, fmt: 'json' | 'csv' | 'markdown') =>
    `${API_V8_BASE}/publication/export/${encodeURIComponent(runKey)}?fmt=${fmt}`,

  // Phase 9 endpoints
  getDatasetsAuditV9: () => fetchJson<Record<string, any>>(`${API_V9_BASE}/datasets/audit`),
  getOperationsOverviewV9: () => fetchJson<Record<string, any>>(`${API_V9_BASE}/operations/overview`),
  runScheduleV9: (sourceId: string) =>
    fetchJson<Record<string, any>>(`${API_V9_BASE}/schedules/${encodeURIComponent(sourceId)}/run`, {
      method: 'POST',
    }),
  runInferenceV9: (domain: 'atmospheric' | 'planetary' | 'cosmic') =>
    fetchJson<Record<string, any>>(`${API_V9_BASE}/inference/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain }),
    }),
  reviewEventV9: (eventUid: string, reviewStatus: 'acknowledged' | 'false_positive' | 'confirmed' | 'unreviewed') =>
    fetchJson<Record<string, any>>(`${API_V9_BASE}/events/${encodeURIComponent(eventUid)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review_status: reviewStatus }),
    }),
  investigateAgentV9: (query: string) =>
    fetchJson<Record<string, any>>(`${API_V9_BASE}/agent/investigate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    }),
  listInvestigationsV9: () => fetchJson<Record<string, any>>(`${API_V9_BASE}/agent/investigations`),
};
