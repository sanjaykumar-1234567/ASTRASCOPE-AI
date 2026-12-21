import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, CloudDownload, Database, FileCheck2, Globe2, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { ModuleErrorBoundary } from '../../components/ModuleErrorBoundary';
import { astrascopeApi } from '../../services/api';

export const DataProvenanceView: React.FC = () => {
  const [sources, setSources] = useState<any[]>([]);
  const [provData, setProvData] = useState<Record<string, any> | null>(null);
  const [externalCatalog, setExternalCatalog] = useState<any[]>([]);
  const [twinConfigs, setTwinConfigs] = useState<any[]>([]);
  const [domainFilter, setDomainFilter] = useState<string>('');
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [geoFile, setGeoFile] = useState<File | null>(null);
  const [geoName, setGeoName] = useState('');
  const [twinName, setTwinName] = useState('Default Earth-Atmosphere Binding');
  const [twinTarget, setTwinTarget] = useState('atmospheric-3d-lab');

  const loadAll = async (domain = domainFilter) => {
    try {
      const [srcRes, provRes, extRes, twinRes] = await Promise.all([
        astrascopeApi.getSourcesV6(),
        astrascopeApi.getProvenanceV6(domain || undefined),
        astrascopeApi.getExternalAssetsCatalogV6(),
        astrascopeApi.getDigitalTwinConfigsV6(),
      ]);
      setSources(srcRes.sources || []);
      setProvData(provRes);
      setExternalCatalog(extRes.items || []);
      setTwinConfigs(twinRes.configs || []);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to load provenance registry');
    }
  };

  useEffect(() => {
    loadAll('');
  }, []);

  const handleCheckSource = async (sourceId: string) => {
    setCheckingId(sourceId);
    setStatusMsg(`Checking ${sourceId}...`);
    try {
      const res = await astrascopeApi.checkSourceV6(sourceId);
      setStatusMsg(`${sourceId}: ${res.status} (${res.latency_ms} ms)${res.last_error ? ` — ${res.last_error}` : ''}`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Health check failed');
    } finally {
      setCheckingId(null);
    }
  };

  const handleIngestGeojson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geoFile) return;
    setStatusMsg('Validating & ingesting GeoJSON...');
    try {
      const fd = new FormData();
      fd.append('file', geoFile);
      fd.append('dataset_name', geoName || geoFile.name);
      fd.append('source', 'User Geospatial Upload');
      fd.append('license_name', 'CC BY 4.0');
      const res = await astrascopeApi.ingestGeojsonV6(fd);
      setStatusMsg(`Ingested ${res.dataset_name} (${res.crs}, SHA-256 ${res.sha256_checksum.slice(0, 12)}...)`);
      setGeoFile(null);
      setGeoName('');
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'GeoJSON ingestion failed');
    }
  };

  const handleIngestOpenMeteo = async () => {
    setStatusMsg('Querying Open-Meteo ECMWF/ERA5 profile...');
    try {
      const res = await astrascopeApi.ingestOpenMeteoV6({
        latitude: 41.9028,
        longitude: 12.4964,
        location_name: 'Rome Observatory (UCI Reference)',
      });
      setStatusMsg(`Ingested Open-Meteo profile (${res.record_uid}, SHA-256 ${res.sha256_checksum.slice(0, 12)}...)`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Open-Meteo ingestion failed');
    }
  };

  const handleImportExternal3D = async (externalId: string) => {
    setImportingId(externalId);
    setStatusMsg(`Downloading & validating ${externalId}...`);
    try {
      const res = await astrascopeApi.importExternalAssetV6(externalId);
      setStatusMsg(`Imported ${res.name} (${res.file_size_bytes} bytes, status: ${res.validation_status})`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'External 3D import failed');
    } finally {
      setImportingId(null);
    }
  };

  const handleSaveTwin = async () => {
    setStatusMsg('Saving Digital Twin binding...');
    try {
      const res = await astrascopeApi.saveDigitalTwinConfigV6({
        name: twinName,
        target_module: twinTarget,
        config: {
          bound_records: (provData?.records || []).slice(0, 3).map((r: any) => r.record_uid),
          opacity: 0.85,
          temporal_mode: 'latest_verified',
        },
      });
      setStatusMsg(`Saved Digital Twin ${res.twin_uid} -> ${res.target_module}`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save Digital Twin');
    }
  };

  const records: any[] = provData?.records || [];
  const analytics = provData?.analytics || {};

  return (
    <div className="space-y-6" data-testid="data-provenance-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            Data Provenance Observatory &amp; Scientific Source Registry
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time source health, dataset lineage, SHA-256 verification, license attribution, geospatial/atmospheric ingestion, and Unified Digital Twin bindings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={domainFilter}
            onChange={(e) => {
              setDomainFilter(e.target.value);
              loadAll(e.target.value);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
          >
            <option value="">All Domains</option>
            <option value="cosmic">Cosmic</option>
            <option value="planetary">Planetary</option>
            <option value="atmospheric">Atmospheric</option>
            <option value="3d_assets">3D Assets</option>
          </select>
          <button
            type="button"
            onClick={() => loadAll()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="glass-panel rounded-xl px-4 py-2.5 text-xs font-mono text-cyan-200 border-cyan-500/30">
          {statusMsg}
        </div>
      )}

      {/* KPI Summary derived strictly from stored DB records */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">Registered Sources</div>
          <div className="text-lg font-bold text-white mt-0.5">{sources.length}</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">Provenance Records</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">{records.length}</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">Average Quality Score</div>
          <div className="text-lg font-bold text-emerald-300 mt-0.5">{analytics.average_quality_score ?? 0}%</div>
        </div>
        <div className="glass-panel rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">Tracked Storage</div>
          <div className="text-lg font-bold text-violet-300 mt-0.5">
            {((analytics.total_storage_bytes || 0) / 1024).toFixed(1)} KB
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
            Data Format Distribution (Stored Records)
          </div>
          <div className="h-48">
            <ModuleErrorBoundary moduleName="Format Distribution Chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.format_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="format" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                  <Bar dataKey="count" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ModuleErrorBoundary>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
            Validation Outcomes (Stored Records)
          </div>
          <div className="h-48">
            <ModuleErrorBoundary moduleName="Validation Outcomes Chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.validation_outcomes || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="status" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#070c1c', borderColor: '#334155', fontSize: '11px' }} />
                  <Bar dataKey="count" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ModuleErrorBoundary>
          </div>
        </div>
      </div>

      {/* Ingestion & Digital Twin Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleIngestGeojson} className="glass-panel rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <Globe2 className="w-4 h-4 text-cyan-400" /> Geospatial GeoJSON Ingestion
          </div>
          <input
            type="text"
            placeholder="Layer name"
            value={geoName}
            onChange={(e) => setGeoName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-100"
          />
          <input
            type="file"
            accept=".geojson,.json"
            onChange={(e) => setGeoFile(e.target.files?.[0] || null)}
            className="w-full text-[11px] text-slate-300"
          />
          <button
            type="submit"
            disabled={!geoFile}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 disabled:opacity-40"
          >
            <Upload className="w-3.5 h-3.5" /> Validate &amp; Ingest GeoJSON
          </button>
        </form>

        <div className="glass-panel rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <CloudDownload className="w-4 h-4 text-violet-400" /> Live Atmospheric &amp; NASA 3D Import
          </div>
          <button
            type="button"
            onClick={handleIngestOpenMeteo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-violet-500/20 border border-violet-400/50 text-violet-200"
          >
            <CloudDownload className="w-3.5 h-3.5" /> Ingest Open-Meteo (Rome 41.9°N, 12.5°E)
          </button>
          <div className="space-y-1.5 pt-1">
            {externalCatalog.map((item) => (
              <div key={item.external_id} className="flex items-center justify-between gap-2 p-2 rounded bg-slate-900/70 border border-slate-800">
                <div className="truncate">
                  <div className="font-medium text-slate-200 truncate">{item.name}</div>
                  <div className="text-[10px] text-slate-400">{item.license_name}</div>
                </div>
                <button
                  type="button"
                  disabled={importingId === item.external_id}
                  onClick={() => handleImportExternal3D(item.external_id)}
                  className="shrink-0 px-2 py-1 rounded bg-cyan-500/20 text-cyan-200 text-[11px]"
                >
                  {importingId === item.external_id ? 'Importing...' : 'Import GLB'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-semibold text-white flex items-center gap-1.5">
            <Database className="w-4 h-4 text-emerald-400" /> Unified Digital Twin Bindings ({twinConfigs.length})
          </div>
          <input
            type="text"
            value={twinName}
            onChange={(e) => setTwinName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-100"
          />
          <select
            value={twinTarget}
            onChange={(e) => setTwinTarget(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-100"
          >
            <option value="atmospheric-3d-lab">Atmospheric 3D Laboratory</option>
            <option value="planetary">Planetary Intelligence</option>
            <option value="solar-system">Solar System Explorer</option>
            <option value="cosmic">Cosmic Intelligence</option>
            <option value="spacecraft-explorer">Spacecraft Explorer</option>
          </select>
          <button
            type="button"
            onClick={handleSaveTwin}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Save Digital Twin Binding
          </button>
        </div>
      </div>

      {/* Source Registry Table */}
      <div className="glass-panel rounded-xl p-4 overflow-x-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          Central Scientific Data Source Registry
        </div>
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Source</th>
              <th className="py-2 pr-3">Domain</th>
              <th className="py-2 pr-3">License</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Latency</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {sources.map((s) => (
              <tr key={s.source_id}>
                <td className="py-2 pr-3 font-medium text-slate-100">{s.provider}</td>
                <td className="py-2 pr-3 font-mono text-slate-300">{s.domain}</td>
                <td className="py-2 pr-3 text-slate-400">{s.license_name}</td>
                <td className="py-2 pr-3 font-mono text-cyan-300">{s.status}</td>
                <td className="py-2 pr-3 font-mono text-slate-300">{s.latency_ms ? `${s.latency_ms} ms` : '—'}</td>
                <td className="py-2">
                  <button
                    type="button"
                    disabled={checkingId === s.source_id}
                    onClick={() => handleCheckSource(s.source_id)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200"
                  >
                    {checkingId === s.source_id ? 'Checking...' : 'Check Health'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stored Provenance Records Table */}
      <div className="glass-panel rounded-xl p-4 overflow-x-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3 flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4" /> Dataset &amp; Asset Provenance Records
        </div>
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Dataset / Asset</th>
              <th className="py-2 pr-3">Provider &amp; License</th>
              <th className="py-2 pr-3">CRS / Coverage</th>
              <th className="py-2 pr-3">Format / Size</th>
              <th className="py-2 pr-3">SHA-256</th>
              <th className="py-2">Quality / Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {records.map((r) => (
              <tr key={r.record_uid}>
                <td className="py-2 pr-3">
                  <div className="font-medium text-slate-100">{r.dataset_name}</div>
                  <div className="text-[10px] font-mono text-slate-400">{r.record_uid}</div>
                </td>
                <td className="py-2 pr-3 text-slate-300">
                  <div>{r.provider}</div>
                  <div className="text-[10px] text-slate-400">{r.license_name}</div>
                </td>
                <td className="py-2 pr-3 text-slate-300">
                  <div>{r.crs}</div>
                  <div className="text-[10px] text-slate-400">{r.geographic_coverage}</div>
                </td>
                <td className="py-2 pr-3 font-mono text-slate-300">
                  {r.file_format} · {(r.file_size_bytes / 1024).toFixed(1)} KB
                </td>
                <td className="py-2 pr-3 font-mono text-[11px] text-cyan-300">
                  {r.sha256_checksum ? `${r.sha256_checksum.slice(0, 12)}...` : '—'}
                </td>
                <td className="py-2 font-mono text-emerald-300">
                  {r.quality_score}% · {r.validation_status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
