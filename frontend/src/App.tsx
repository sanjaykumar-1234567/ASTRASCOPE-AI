import { lazy, Suspense, useEffect, useState } from 'react';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { DashboardLayout } from './layouts/DashboardLayout';
import { CommandCenterView } from './modules/command-center/CommandCenterView';
import { astrascopeApi } from './services/api';
import type {
  DatasetItem,
  ExperimentItem,
  HealthStatus,
  ModelItem,
  NavSection,
  PlatformMetadata,
  VisualizationTab,
} from './types/platform';

const VisualizationLab = lazy(() =>
  import('./modules/visualization/VisualizationLab').then((m) => ({ default: m.VisualizationLab }))
);
const DatasetObservatoryView = lazy(() =>
  import('./modules/observatory/DatasetObservatoryView').then((m) => ({
    default: m.DatasetObservatoryView,
  }))
);
const AILabView = lazy(() =>
  import('./modules/ai-lab/AILabView').then((m) => ({ default: m.AILabView }))
);
const ForecastReliabilityView = lazy(() =>
  import('./modules/forecast-reliability/ForecastReliabilityView').then((m) => ({
    default: m.ForecastReliabilityView,
  }))
);
const BenchmarkCenterView = lazy(() =>
  import('./modules/benchmark-center/BenchmarkCenterView').then((m) => ({
    default: m.BenchmarkCenterView,
  }))
);
const TelemetryView = lazy(() =>
  import('./modules/telemetry/TelemetryView').then((m) => ({ default: m.TelemetryView }))
);
const SatelliteMissionLabView = lazy(() =>
  import('./modules/satellite-missions/SatelliteMissionLabView').then((m) => ({
    default: m.SatelliteMissionLabView,
  }))
);
const DisasterIntelligenceLabView = lazy(() =>
  import('./modules/disaster-intelligence/DisasterIntelligenceLabView').then((m) => ({
    default: m.DisasterIntelligenceLabView,
  }))
);
const SimulationStudioView = lazy(() =>
  import('./modules/simulation-studio/SimulationStudioView').then((m) => ({
    default: m.SimulationStudioView,
  }))
);
const CrossDomainView = lazy(() =>
  import('./modules/cross-domain/CrossDomainView').then((m) => ({
    default: m.CrossDomainView,
  }))
);
const ExplainableAIView = lazy(() =>
  import('./modules/explainable-ai/ExplainableAIView').then((m) => ({
    default: m.ExplainableAIView,
  }))
);
const ModelStudioView = lazy(() =>
  import('./modules/model-studio/ModelStudioView').then((m) => ({ default: m.ModelStudioView }))
);
const AssetLibraryView = lazy(() =>
  import('./modules/asset-library/AssetLibraryView').then((m) => ({ default: m.AssetLibraryView }))
);
const ProceduralGeneratorView = lazy(() =>
  import('./modules/procedural-generator/ProceduralGeneratorView').then((m) => ({
    default: m.ProceduralGeneratorView,
  }))
);
const PlanetaryModelsView = lazy(() =>
  import('./modules/planetary-models/PlanetaryModelsView').then((m) => ({
    default: m.PlanetaryModelsView,
  }))
);
const SolarSystemView = lazy(() =>
  import('./modules/solar-system/SolarSystemView').then((m) => ({ default: m.SolarSystemView }))
);
const SpacecraftExplorerView = lazy(() =>
  import('./modules/spacecraft-explorer/SpacecraftExplorerView').then((m) => ({
    default: m.SpacecraftExplorerView,
  }))
);
const Atmospheric3DLabView = lazy(() =>
  import('./modules/atmospheric-3d-lab/Atmospheric3DLabView').then((m) => ({
    default: m.Atmospheric3DLabView,
  }))
);
const DataProvenanceView = lazy(() =>
  import('./modules/data-provenance/DataProvenanceView').then((m) => ({
    default: m.DataProvenanceView,
  }))
);
const GeospatialDeepLearningView = lazy(() =>
  import('./modules/geospatial-dl/GeospatialDeepLearningView').then((m) => ({
    default: m.GeospatialDeepLearningView,
  }))
);
const CosmicDeepLearningView = lazy(() =>
  import('./modules/cosmic-dl/CosmicDeepLearningView').then((m) => ({
    default: m.CosmicDeepLearningView,
  }))
);
const AtmosphericResearchView = lazy(() =>
  import('./modules/atmospheric-research/AtmosphericResearchView').then((m) => ({
    default: m.AtmosphericResearchView,
  }))
);
const AnomalyIntelligenceView = lazy(() =>
  import('./modules/anomaly-intelligence/AnomalyIntelligenceView').then((m) => ({
    default: m.AnomalyIntelligenceView,
  }))
);
const ModelWorkbenchView = lazy(() =>
  import('./modules/model-workbench/ModelWorkbenchView').then((m) => ({
    default: m.ModelWorkbenchView,
  }))
);
const ResearchPublicationView = lazy(() =>
  import('./modules/research-publication/ResearchPublicationView').then((m) => ({
    default: m.ResearchPublicationView,
  }))
);
const ResearchAgentView = lazy(() =>
  import('./modules/research-agent/ResearchAgentView').then((m) => ({
    default: m.ResearchAgentView,
  }))
);
const OperationalCenterView = lazy(() =>
  import('./modules/operational-center/OperationalCenterView').then((m) => ({
    default: m.OperationalCenterView,
  }))
);
const CosmicView = lazy(() =>
  import('./modules/cosmic/CosmicView').then((m) => ({ default: m.CosmicView }))
);
const PlanetaryView = lazy(() =>
  import('./modules/planetary/PlanetaryView').then((m) => ({ default: m.PlanetaryView }))
);
const AtmosphericView = lazy(() =>
  import('./modules/atmospheric/AtmosphericView').then((m) => ({ default: m.AtmosphericView }))
);
const ResearchView = lazy(() =>
  import('./modules/research/ResearchView').then((m) => ({ default: m.ResearchView }))
);

function ModuleLoadingFallback({ label }: { label: string }) {
  return (
    <div className="glass-panel rounded-xl p-6 text-xs text-cyan-300 animate-pulse">
      Loading {label}...
    </div>
  );
}

function getSectionFromHash(): NavSection {
  if (typeof window === 'undefined') return 'command-center';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return (raw || 'command-center') as NavSection;
}

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>(getSectionFromHash);
  const [vizTab, setVizTab] = useState<VisualizationTab>('earth');
  const [studioAssetUid, setStudioAssetUid] = useState<string | null>(null);

  const navigateTo = (section: NavSection) => {
    setActiveSection(section);
    if (typeof window !== 'undefined' && window.location.hash !== `#/${section}`) {
      window.location.hash = `#/${section}`;
    }
  };

  useEffect(() => {
    const onHashChange = () => {
      const next = getSectionFromHash();
      setActiveSection(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<PlatformMetadata | null>(null);
  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [models, setModels] = useState<ModelItem[]>([]);
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);

  useEffect(() => {
    let active = true;
    async function loadPlatformData() {
      try {
        const [h, m, ds, md, exp] = await Promise.all([
          astrascopeApi.getHealth(),
          astrascopeApi.getMetadata(),
          astrascopeApi.getDatasets(),
          astrascopeApi.getModels(),
          astrascopeApi.getExperiments(),
        ]);
        if (!active) return;
        setHealth(h);
        setMetadata(m);
        setDatasets(ds);
        setModels(md);
        setExperiments(exp);
        setHealthError(null);
      } catch (err) {
        if (!active) return;
        setHealthError(err instanceof Error ? err.message : 'Backend unreachable');
      }
    }
    loadPlatformData();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenVisualization = (tab: VisualizationTab) => {
    setVizTab(tab);
    navigateTo('visualization-lab');
  };

  const breadcrumbSub =
    activeSection === 'visualization-lab'
      ? vizTab === 'earth'
        ? 'Interactive 3D Earth'
        : vizTab === 'celestial'
          ? '3D Celestial Explorer'
          : vizTab === 'atmosphere'
            ? 'Atmospheric Visualization'
            : 'Satellite Orbit Visualization'
      : undefined;

  return (
    <DashboardLayout
      activeSection={activeSection}
      onNavigate={navigateTo}
      health={health}
      healthError={healthError}
      breadcrumbSub={breadcrumbSub}
    >
      {activeSection === 'command-center' && (
        <ModuleErrorBoundary key="command-center" moduleName="Command Center">
          <CommandCenterView
            health={health}
            metadata={metadata}
            datasets={datasets}
            models={models}
            experiments={experiments}
            onOpenVisualization={handleOpenVisualization}
            onNavigate={navigateTo}
          />
        </ModuleErrorBoundary>
      )}

      {activeSection === 'visualization-lab' && (
        <ModuleErrorBoundary key="visualization-lab" moduleName="3D Visualization Lab">
          <Suspense fallback={<ModuleLoadingFallback label="3D Visualization Lab" />}>
            <VisualizationLab activeTab={vizTab} onTabChange={setVizTab} />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'dataset-observatory' && (
        <ModuleErrorBoundary key="dataset-observatory" moduleName="Dataset Observatory">
          <Suspense fallback={<ModuleLoadingFallback label="Dataset Observatory" />}>
            <DatasetObservatoryView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'ai-lab' && (
        <ModuleErrorBoundary key="ai-lab" moduleName="Scientific AI Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Scientific AI Lab" />}>
            <AILabView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'forecast-reliability' && (
        <ModuleErrorBoundary key="forecast-reliability" moduleName="Forecast Reliability Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Forecast Reliability Lab" />}>
            <ForecastReliabilityView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'benchmark-center' && (
        <ModuleErrorBoundary key="benchmark-center" moduleName="Benchmark Center">
          <Suspense fallback={<ModuleLoadingFallback label="Benchmark Center" />}>
            <BenchmarkCenterView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'telemetry' && (
        <ModuleErrorBoundary key="telemetry" moduleName="Live Telemetry">
          <Suspense fallback={<ModuleLoadingFallback label="Live Telemetry" />}>
            <TelemetryView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'satellite-missions' && (
        <ModuleErrorBoundary key="satellite-missions" moduleName="Satellite Mission Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Satellite Mission Lab" />}>
            <SatelliteMissionLabView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'disaster-intelligence' && (
        <ModuleErrorBoundary key="disaster-intelligence" moduleName="Disaster Intelligence">
          <Suspense fallback={<ModuleLoadingFallback label="Disaster Intelligence" />}>
            <DisasterIntelligenceLabView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'simulation-studio' && (
        <ModuleErrorBoundary key="simulation-studio" moduleName="Simulation Studio">
          <Suspense fallback={<ModuleLoadingFallback label="Simulation Studio" />}>
            <SimulationStudioView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'cross-domain' && (
        <ModuleErrorBoundary key="cross-domain" moduleName="Cross-Domain Intel">
          <Suspense fallback={<ModuleLoadingFallback label="Cross-Domain Intel" />}>
            <CrossDomainView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'explainable-ai' && (
        <ModuleErrorBoundary key="explainable-ai" moduleName="Explainable AI Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Explainable AI Lab" />}>
            <ExplainableAIView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'model-studio' && (
        <ModuleErrorBoundary key="model-studio" moduleName="3D Model Studio">
          <Suspense fallback={<ModuleLoadingFallback label="3D Model Studio" />}>
            <ModelStudioView initialAssetUid={studioAssetUid} />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'asset-library' && (
        <ModuleErrorBoundary key="asset-library" moduleName="Scientific Asset Library">
          <Suspense fallback={<ModuleLoadingFallback label="Scientific Asset Library" />}>
            <AssetLibraryView
              onOpenInStudio={(uid) => {
                setStudioAssetUid(uid);
                setActiveSection('model-studio');
              }}
            />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'procedural-generator' && (
        <ModuleErrorBoundary key="procedural-generator" moduleName="Procedural Generator">
          <Suspense fallback={<ModuleLoadingFallback label="Procedural Generator" />}>
            <ProceduralGeneratorView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'planetary-models' && (
        <ModuleErrorBoundary key="planetary-models" moduleName="Planetary Model Explorer">
          <Suspense fallback={<ModuleLoadingFallback label="Planetary Model Explorer" />}>
            <PlanetaryModelsView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'solar-system' && (
        <ModuleErrorBoundary key="solar-system" moduleName="Solar System Explorer">
          <Suspense fallback={<ModuleLoadingFallback label="Solar System Explorer" />}>
            <SolarSystemView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'spacecraft-explorer' && (
        <ModuleErrorBoundary key="spacecraft-explorer" moduleName="Spacecraft Explorer">
          <Suspense fallback={<ModuleLoadingFallback label="Spacecraft Explorer" />}>
            <SpacecraftExplorerView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'atmospheric-3d-lab' && (
        <ModuleErrorBoundary key="atmospheric-3d-lab" moduleName="Atmospheric 3D Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Atmospheric 3D Lab" />}>
            <Atmospheric3DLabView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'data-provenance' && (
        <ModuleErrorBoundary key="data-provenance" moduleName="Data Provenance Observatory">
          <Suspense fallback={<ModuleLoadingFallback label="Data Provenance Observatory" />}>
            <DataProvenanceView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'geospatial-dl' && (
        <ModuleErrorBoundary key="geospatial-dl" moduleName="Geospatial DL Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Geospatial DL Lab" />}>
            <GeospatialDeepLearningView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'cosmic-dl' && (
        <ModuleErrorBoundary key="cosmic-dl" moduleName="Cosmic DL Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Cosmic DL Lab" />}>
            <CosmicDeepLearningView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'atmospheric-research' && (
        <ModuleErrorBoundary key="atmospheric-research" moduleName="Atmospheric Research Lab">
          <Suspense fallback={<ModuleLoadingFallback label="Atmospheric Research Lab" />}>
            <AtmosphericResearchView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'anomaly-intelligence' && (
        <ModuleErrorBoundary key="anomaly-intelligence" moduleName="Anomaly Intelligence">
          <Suspense fallback={<ModuleLoadingFallback label="Anomaly Intelligence" />}>
            <AnomalyIntelligenceView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'model-workbench' && (
        <ModuleErrorBoundary key="model-workbench" moduleName="Model Workbench">
          <Suspense fallback={<ModuleLoadingFallback label="Model Workbench" />}>
            <ModelWorkbenchView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'research-publication' && (
        <ModuleErrorBoundary key="research-publication" moduleName="Research Publication Studio">
          <Suspense fallback={<ModuleLoadingFallback label="Research Publication Studio" />}>
            <ResearchPublicationView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'research-agent' && (
        <ModuleErrorBoundary key="research-agent" moduleName="Scientific AI Research Agent">
          <Suspense fallback={<ModuleLoadingFallback label="Scientific AI Research Agent" />}>
            <ResearchAgentView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'operational-center' && (
        <ModuleErrorBoundary key="operational-center" moduleName="Operational Intelligence Center">
          <Suspense fallback={<ModuleLoadingFallback label="Operational Intelligence Center" />}>
            <OperationalCenterView />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'cosmic' && (
        <ModuleErrorBoundary key="cosmic" moduleName="Cosmic Intelligence">
          <Suspense fallback={<ModuleLoadingFallback label="Cosmic Intelligence" />}>
            <CosmicView datasets={datasets} models={models} onNavigate={navigateTo} />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'planetary' && (
        <ModuleErrorBoundary key="planetary" moduleName="Planetary Intelligence">
          <Suspense fallback={<ModuleLoadingFallback label="Planetary Intelligence" />}>
            <PlanetaryView datasets={datasets} models={models} onNavigate={navigateTo} />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'atmospheric' && (
        <ModuleErrorBoundary key="atmospheric" moduleName="Atmospheric Intelligence">
          <Suspense fallback={<ModuleLoadingFallback label="Atmospheric Intelligence" />}>
            <AtmosphericView datasets={datasets} models={models} onNavigate={navigateTo} />
          </Suspense>
        </ModuleErrorBoundary>
      )}

      {activeSection === 'research' && (
        <ModuleErrorBoundary key="research" moduleName="Research & Registry">
          <Suspense fallback={<ModuleLoadingFallback label="Research & Registry" />}>
            <ResearchView datasets={datasets} models={models} experiments={experiments} />
          </Suspense>
        </ModuleErrorBoundary>
      )}
    </DashboardLayout>
  );
}

export default App;
