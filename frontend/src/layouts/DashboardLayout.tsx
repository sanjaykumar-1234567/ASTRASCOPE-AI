import React, { useState } from 'react';
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  Eye,
  Flame,
  FlaskConical,
  Globe2,
  Menu,
  Microscope,
  Network,
  Orbit,
  Radio,
  Satellite,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  User,
  Wind,
  X,
} from 'lucide-react';
import type { HealthStatus, NavSection } from '../types/platform';

interface DashboardLayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  health: HealthStatus | null;
  healthError: string | null;
  breadcrumbSub?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string }[] = [
  { id: 'command-center', label: 'Command Center', icon: Compass },
  { id: 'visualization-lab', label: '3D Visualization Lab', icon: Orbit, badge: 'PoC' },
  { id: 'dataset-observatory', label: 'Dataset Observatory', icon: Database, badge: 'P2' },
  { id: 'ai-lab', label: 'Scientific AI Lab', icon: Microscope, badge: 'P2' },
  { id: 'forecast-reliability', label: 'Forecast Reliability Lab', icon: Activity, badge: 'P3' },
  { id: 'benchmark-center', label: 'Benchmark Center', icon: ShieldCheck, badge: 'P3' },
  { id: 'telemetry', label: 'Live Telemetry', icon: Radio, badge: 'P3' },
  { id: 'satellite-missions', label: 'Satellite Mission Lab', icon: Satellite, badge: 'P4' },
  { id: 'disaster-intelligence', label: 'Disaster Intelligence', icon: Flame, badge: 'P4' },
  { id: 'simulation-studio', label: 'Simulation Studio', icon: Sliders, badge: 'P4' },
  { id: 'cross-domain', label: 'Cross-Domain Intel', icon: Network, badge: 'P4' },
  { id: 'explainable-ai', label: 'Explainable AI Lab', icon: Eye, badge: 'P4' },
  { id: 'model-studio', label: '3D Model Studio', icon: Orbit, badge: 'P5' },
  { id: 'asset-library', label: 'Scientific Asset Library', icon: Database, badge: 'P5' },
  { id: 'procedural-generator', label: 'Procedural Generator', icon: Sparkles, badge: 'P5' },
  { id: 'planetary-models', label: 'Planetary Model Explorer', icon: Globe2, badge: 'P5' },
  { id: 'solar-system', label: 'Solar System Explorer', icon: Compass, badge: 'P5' },
  { id: 'spacecraft-explorer', label: 'Spacecraft Explorer', icon: Satellite, badge: 'P5' },
  { id: 'atmospheric-3d-lab', label: 'Atmospheric 3D Lab', icon: Wind, badge: 'P5' },
  { id: 'data-provenance', label: 'Data Provenance Observatory', icon: ShieldCheck, badge: 'P6' },
  { id: 'geospatial-dl', label: 'Geospatial DL Lab', icon: Globe2, badge: 'P7' },
  { id: 'cosmic-dl', label: 'Cosmic DL Lab', icon: Sparkles, badge: 'P7' },
  { id: 'atmospheric-research', label: 'Atmospheric Research Lab', icon: Wind, badge: 'P7' },
  { id: 'anomaly-intelligence', label: 'Anomaly Intelligence', icon: Activity, badge: 'P7' },
  { id: 'model-workbench', label: 'Model Workbench', icon: FlaskConical, badge: 'P7' },
  { id: 'research-publication', label: 'Research Publication Studio', icon: ShieldCheck, badge: 'P8' },
  { id: 'research-agent', label: 'Scientific AI Research Agent', icon: Microscope, badge: 'P9' },
  { id: 'operational-center', label: 'Operational Intelligence Center', icon: Activity, badge: 'P9' },
  { id: 'cosmic', label: 'Cosmic Intelligence', icon: Sparkles },
  { id: 'planetary', label: 'Planetary Intelligence', icon: Globe2 },
  { id: 'atmospheric', label: 'Atmospheric Intelligence', icon: Wind },
  { id: 'research', label: 'Research & Registry', icon: FlaskConical },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeSection,
  onNavigate,
  health,
  healthError,
  breadcrumbSub,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSection);

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100 flex">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col bg-[#070c1c]/95 border-r border-cyan-500/15 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/20">
              <Orbit className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <div className="text-sm font-bold tracking-wide text-white">ASTRASCOPE AI</div>
                <div className="text-[9px] text-cyan-400/90 tracking-wider uppercase leading-tight">
                  Universal &amp; Planetary Intelligence
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 via-blue-500/15 to-transparent border border-cyan-400/40 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-[10px] text-violet-200">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-2 flex items-center gap-2.5">
            <Activity
              className={`w-4 h-4 shrink-0 ${
                health ? 'text-emerald-400' : healthError ? 'text-amber-400' : 'text-slate-500'
              }`}
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-200 truncate">
                  {health ? 'API Online' : healthError ? 'API Offline Mode' : 'Connecting...'}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {health ? `v${health.version}` : 'Standalone UI active'}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="h-16 px-4 lg:px-6 border-b border-slate-800/80 bg-[#070c1c]/80 backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative hidden sm:block w-64 md:w-80">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search celestial, planetary, or atmospheric..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                aria-label="Global search placeholder"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:border-cyan-500/40 transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl glass-panel p-3 z-50 text-xs space-y-2">
                  <div className="font-semibold text-slate-200">System Notices</div>
                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-slate-300">
                    Phase 1 active: 4 interactive 3D visualizations &amp; FastAPI registry scaffold ready.
                  </div>
                  <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-slate-400">
                    ML training pipelines and live telemetry streams are scheduled for Phase 2.
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-violet-600 flex items-center justify-center text-white">
                <User className="w-4 h-4" />
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-medium text-slate-200">Research Lead</div>
                <div className="text-[10px] text-slate-400">Architect Workspace</div>
              </div>
            </div>
          </div>
        </header>

        {/* Breadcrumb */}
        <div className="px-4 lg:px-6 py-2.5 border-b border-slate-900 bg-[#050916] flex items-center gap-2 text-xs text-slate-400">
          <span className="text-cyan-400 font-medium">ASTRASCOPE AI</span>
          <span>/</span>
          <span className="text-slate-200">{activeNav?.label}</span>
          {breadcrumbSub && (
            <>
              <span>/</span>
              <span className="text-slate-400">{breadcrumbSub}</span>
            </>
          )}
        </div>

        {/* Main Workspace */}
        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
