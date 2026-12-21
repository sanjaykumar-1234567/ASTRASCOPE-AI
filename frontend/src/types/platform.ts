export type DomainId = 'cosmic' | 'planetary' | 'atmospheric';

export type NavSection =
  | 'command-center'
  | 'visualization-lab'
  | 'dataset-observatory'
  | 'ai-lab'
  | 'forecast-reliability'
  | 'benchmark-center'
  | 'telemetry'
  | 'satellite-missions'
  | 'disaster-intelligence'
  | 'simulation-studio'
  | 'cross-domain'
  | 'explainable-ai'
  | 'model-studio'
  | 'asset-library'
  | 'procedural-generator'
  | 'planetary-models'
  | 'solar-system'
  | 'spacecraft-explorer'
  | 'atmospheric-3d-lab'
  | 'data-provenance'
  | 'geospatial-dl'
  | 'cosmic-dl'
  | 'atmospheric-research'
  | 'anomaly-intelligence'
  | 'model-workbench'
  | 'research-publication'
  | 'research-agent'
  | 'operational-center'
  | 'cosmic'
  | 'planetary'
  | 'atmospheric'
  | 'research';

export type VisualizationTab = 'earth' | 'celestial' | 'atmosphere' | 'satellite';

export interface DomainSummary {
  id: string;
  name: string;
  description: string;
  phase_status: string;
}

export interface PlatformMetadata {
  name: string;
  tagline: string;
  version: string;
  phase: string;
  environment: string;
  websocket_ready: boolean;
  websocket_endpoint: string;
  domains: DomainSummary[];
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  database_connected: boolean;
  timestamp: string;
}

export interface DatasetItem {
  id: number;
  slug: string;
  name: string;
  domain: string;
  source_type: string;
  status: string;
  description: string;
  file_path: string | null;
  created_at: string;
}

export interface ModelItem {
  id: number;
  slug: string;
  name: string;
  domain: string;
  framework: string;
  task_type: string;
  status: string;
  description: string;
  artifact_path: string | null;
  created_at: string;
}

export interface ExperimentItem {
  id: number;
  run_key: string;
  name: string;
  domain: string;
  model_slug: string;
  dataset_slug: string;
  status: string;
  parameters: Record<string, unknown>;
  notes: string;
  created_at: string;
}

export interface VisualizationConfigItem {
  slug: string;
  name: string;
  visualization_type: VisualizationTab;
  is_illustrative: boolean;
  config: Record<string, unknown>;
  updated_at: string;
}
