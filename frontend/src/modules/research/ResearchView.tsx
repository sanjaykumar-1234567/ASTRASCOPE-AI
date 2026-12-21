import React from 'react';
import { Database, FlaskConical, Sparkles } from 'lucide-react';
import type { DatasetItem, ExperimentItem, ModelItem } from '../../types/platform';

interface ResearchViewProps {
  datasets: DatasetItem[];
  models: ModelItem[];
  experiments: ExperimentItem[];
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  datasets,
  models,
  experiments,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-emerald-400" />
          Research &amp; Registry Foundation
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          SQLite-backed inventory of Phase 1 sample datasets, untrained model scaffolds, and planned experiment slots.
        </p>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          <Database className="w-4 h-4" />
          Dataset Inventory ({datasets.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Domain</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">File Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {datasets.map((d) => (
                <tr key={d.slug}>
                  <td className="py-2.5 pr-4 font-medium text-slate-200">{d.name}</td>
                  <td className="py-2.5 pr-4 capitalize text-cyan-300">{d.domain}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{d.source_type}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{d.status}</td>
                  <td className="py-2.5 font-mono text-slate-400">{d.file_path || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300 mb-3">
          <Sparkles className="w-4 h-4" />
          Model Registry Scaffolds ({models.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Model</th>
                <th className="py-2 pr-4">Domain</th>
                <th className="py-2 pr-4">Framework</th>
                <th className="py-2 pr-4">Task</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {models.map((m) => (
                <tr key={m.slug}>
                  <td className="py-2.5 pr-4 font-medium text-slate-200">{m.name}</td>
                  <td className="py-2.5 pr-4 capitalize text-violet-300">{m.domain}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{m.framework}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{m.task_type}</td>
                  <td className="py-2.5 font-mono text-amber-300">{m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-3">
          <FlaskConical className="w-4 h-4" />
          Experiment Runs ({experiments.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Run Key</th>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Domain</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {experiments.map((exp) => (
                <tr key={exp.run_key}>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{exp.run_key}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-200">{exp.name}</td>
                  <td className="py-2.5 pr-4 capitalize text-emerald-300">{exp.domain}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-300">{exp.status}</td>
                  <td className="py-2.5 text-slate-400">{exp.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
