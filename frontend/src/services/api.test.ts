import { afterEach, describe, expect, it, vi } from 'vitest';
import { astrascopeApi } from './api';

describe('astrascopeApi Phase 3 client methods', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exports all Phase 3 V3 methods as functions', () => {
    expect(typeof astrascopeApi.getAtmosphericReliabilityV3).toBe('function');
    expect(typeof astrascopeApi.getBenchmarkComparisonV3).toBe('function');
    expect(typeof astrascopeApi.verifyCheckpointV3).toBe('function');
    expect(typeof astrascopeApi.getTelemetryHistoryV3).toBe('function');
    expect(typeof astrascopeApi.triggerReplayV3).toBe('function');
    expect(typeof astrascopeApi.getGalaxy10StatusV3).toBe('function');
    expect(typeof astrascopeApi.getGeospatialRastersV3).toBe('function');
    expect(typeof astrascopeApi.getSegmentationStatusV3).toBe('function');
    expect(typeof astrascopeApi.getCommandCenterSummaryV4).toBe('function');
    expect(typeof astrascopeApi.getCosmicDiscoveryV4).toBe('function');
    expect(typeof astrascopeApi.getDisasterIntelligenceV4).toBe('function');
    expect(typeof astrascopeApi.getAtmosphericAnomaliesV4).toBe('function');
    expect(typeof astrascopeApi.getSatelliteMissionsV4).toBe('function');
    expect(typeof astrascopeApi.getCrossDomainGraphV4).toBe('function');
    expect(typeof astrascopeApi.runSimulationV4).toBe('function');
    expect(typeof astrascopeApi.getExplainabilitySummaryV4).toBe('function');
    expect(typeof astrascopeApi.listAssetsV5).toBe('function');
    expect(typeof astrascopeApi.uploadAssetV5).toBe('function');
    expect(typeof astrascopeApi.deleteAssetV5).toBe('function');
    expect(typeof astrascopeApi.saveSceneV5).toBe('function');
    expect(typeof astrascopeApi.saveProceduralConfigV5).toBe('function');
    expect(typeof astrascopeApi.getExternalCatalogV5).toBe('function');
    expect(typeof astrascopeApi.getSourcesV6).toBe('function');
    expect(typeof astrascopeApi.checkSourceV6).toBe('function');
    expect(typeof astrascopeApi.getProvenanceV6).toBe('function');
    expect(typeof astrascopeApi.ingestGeojsonV6).toBe('function');
    expect(typeof astrascopeApi.getGeospatialGeojsonV6).toBe('function');
    expect(typeof astrascopeApi.ingestOpenMeteoV6).toBe('function');
    expect(typeof astrascopeApi.getExternalAssetsCatalogV6).toBe('function');
    expect(typeof astrascopeApi.importExternalAssetV6).toBe('function');
    expect(typeof astrascopeApi.getDigitalTwinConfigsV6).toBe('function');
    expect(typeof astrascopeApi.saveDigitalTwinConfigV6).toBe('function');
    expect(typeof astrascopeApi.getWorkbenchOverviewV7).toBe('function');
    expect(typeof astrascopeApi.startTrainingJobV7).toBe('function');
    expect(typeof astrascopeApi.promoteModelV7).toBe('function');
    expect(typeof astrascopeApi.compareModelsV7).toBe('function');
    expect(typeof astrascopeApi.getGeospatialSummaryV7).toBe('function');
    expect(typeof astrascopeApi.getCosmicSummaryV7).toBe('function');
    expect(typeof astrascopeApi.getAtmosphericSummaryV7).toBe('function');
    expect(typeof astrascopeApi.getAnomalyBenchmarkV7).toBe('function');
    expect(typeof astrascopeApi.getXaiResearchV7).toBe('function');
    expect(typeof astrascopeApi.getAtmosphericValidationV8).toBe('function');
    expect(typeof astrascopeApi.getAnomalyValidationV8).toBe('function');
    expect(typeof astrascopeApi.getPlanetaryVitValidationV8).toBe('function');
    expect(typeof astrascopeApi.getPublicationExperimentV8).toBe('function');
    expect(typeof astrascopeApi.getPublicationExportUrlV8).toBe('function');
    expect(typeof astrascopeApi.getDatasetsAuditV9).toBe('function');
    expect(typeof astrascopeApi.getOperationsOverviewV9).toBe('function');
    expect(typeof astrascopeApi.runScheduleV9).toBe('function');
    expect(typeof astrascopeApi.runInferenceV9).toBe('function');
    expect(typeof astrascopeApi.reviewEventV9).toBe('function');
    expect(typeof astrascopeApi.investigateAgentV9).toBe('function');
    expect(typeof astrascopeApi.listInvestigationsV9).toBe('function');
  });

  it.each([1, 3, 6])(
    'getAtmosphericReliabilityV3 calls benchmark endpoint with horizon=%i',
    async (horizon) => {
      const mockPayload = {
        status: 'completed',
        horizon: `${horizon}h`,
        eval_sample_hash: 'd2a9c4ff26e5ffbd',
        eval_count: 1384,
        dataset_checksum: 'abc123',
        features: ['CO(GT)'],
        models: [],
        series_sample: [],
      };
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => mockPayload,
      } as Response);

      const res = await astrascopeApi.getAtmosphericReliabilityV3(horizon);
      expect(res.horizon).toBe(`${horizon}h`);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining(`/api/v3/atmospheric/reliability/benchmark?horizon=${horizon}`),
        undefined
      );
    }
  );

  it('throws descriptive error when API responds with non-OK status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    } as Response);

    await expect(astrascopeApi.getAtmosphericReliabilityV3(1)).rejects.toThrow(
      /returned 500: Internal Server Error/
    );
  });
});
