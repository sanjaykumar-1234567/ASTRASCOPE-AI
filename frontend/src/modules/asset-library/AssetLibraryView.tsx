import React, { useEffect, useState } from 'react';
import { Box, CheckCircle2, ExternalLink, Search, Trash2, Upload } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

interface AssetLibraryViewProps {
  onOpenInStudio: (assetUid: string) => void;
}

export const AssetLibraryView: React.FC<AssetLibraryViewProps> = ({ onOpenInStudio }) => {
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [assets, setAssets] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  // Upload form state
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Custom Models');
  const [licenseName, setLicenseName] = useState('MIT');
  const [source] = useState('User Upload');

  const refreshAssets = async () => {
    setLoading(true);
    try {
      const list = await astrascopeApi.listAssetsV5(selectedCat, search);
      setAssets(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    astrascopeApi.getAssetCategoriesV5().then((r) => setCategories(r.categories || [])).catch(() => undefined);
    astrascopeApi.getExternalCatalogV5().then(setCatalog).catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshAssets();
  }, [selectedCat, search]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploadMsg('Uploading and validating 3D asset...');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', name.trim() || file.name);
      fd.append('category', category);
      fd.append('license_name', licenseName);
      fd.append('source', source);
      const res = await astrascopeApi.uploadAssetV5(fd);
      setUploadMsg(`Uploaded '${res.name}' (${res.validation_status}, ${res.validation?.vertex_count ?? 0} verts).`);
      setFile(null);
      setName('');
      await refreshAssets();
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const handleDelete = async (uid: string) => {
    await astrascopeApi.deleteAssetV5(uid);
    await refreshAssets();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Box className="w-5 h-5 text-cyan-400" />
          Scientific 3D Asset Library
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Upload, validate, search, and manage GLB, GLTF, OBJ, and STL scientific 3D models with SHA-256 and license provenance.
        </p>
      </div>

      {/* Upload Form */}
      <form onSubmit={handleUpload} className="glass-panel rounded-xl p-4 space-y-3 text-xs">
        <div className="font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
          <Upload className="w-4 h-4" /> Upload 3D Asset (.glb, .gltf, .obj, .stl)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="file"
            accept=".glb,.gltf,.obj,.stl"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-300"
            aria-label="3D model file"
          />
          <input
            type="text"
            placeholder="Asset name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200"
          >
            {(categories.length ? categories : ['Custom Models']).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="License (e.g. MIT, CC BY 4.0)"
            value={licenseName}
            onChange={(e) => setLicenseName(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200"
          />
          <button
            type="submit"
            disabled={!file}
            className="px-4 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/50 text-cyan-200 font-medium"
          >
            Upload &amp; Validate
          </button>
        </div>
        {uploadMsg && <div className="font-mono text-cyan-300">{uploadMsg}</div>}
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assets..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
          />
        </div>
        <select
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Asset Grid */}
      {loading ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">Loading asset library...</div>
      ) : assets.length === 0 ? (
        <div className="glass-panel rounded-xl p-6 text-xs text-slate-400">
          No 3D assets uploaded yet. Upload a `.glb`, `.gltf`, `.obj`, or `.stl` model above or export one from the Procedural Model Generator.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((a) => (
            <div key={a.asset_uid} className="glass-panel rounded-xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white truncate">{a.name}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" /> {a.validation_status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                .{a.format} · {(a.file_size_bytes / 1024).toFixed(1)} KB · {a.category}
              </div>
              <div className="text-[11px] text-slate-300">
                Vertices: {a.validation?.vertex_count ?? 0} · Triangles: {a.validation?.triangle_count ?? 0}
              </div>
              <div className="text-[10px] text-slate-400">License: {a.license_name} · Source: {a.source}</div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenInStudio(a.asset_uid)}
                  className="flex-1 py-1.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-medium"
                >
                  Open in 3D Studio
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(a.asset_uid)}
                  className="p-1.5 rounded bg-slate-900 border border-slate-700 text-rose-300 hover:bg-rose-950/40"
                  aria-label={`Delete ${a.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* NASA 3D Resources & Blender Workflow */}
      {catalog && (
        <div className="glass-panel rounded-xl p-4 text-xs space-y-2">
          <div className="font-semibold uppercase tracking-wider text-violet-300">
            External Scientific 3D Repositories &amp; Blender Workflow
          </div>
          <p className="text-slate-400">{catalog.blender_workflow}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {(catalog.sources || []).map((s: any) => (
              <div key={s.id} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="font-medium text-slate-100 flex items-center justify-between">
                  <span>{s.name}</span>
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-cyan-400 inline-flex items-center gap-1">
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">License: {s.license}</div>
                <div className="text-[11px] text-slate-400">{s.notes}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
