import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from './App';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';

vi.mock('plotly.js-dist-min', () => ({ default: {} }));
vi.mock('react-plotly.js/factory', () => ({
  default: () => () => <div data-testid="plotly-mock" />,
}));

vi.mock('./services/api', () => ({
  astrascopeApi: {
    getHealth: vi.fn().mockResolvedValue({
      status: 'ok',
      service: 'ASTRASCOPE AI',
      version: '0.1.0-phase1',
      database_connected: true,
      timestamp: '2026-01-01T00:00:00Z',
    }),
    getMetadata: vi.fn().mockResolvedValue({
      name: 'ASTRASCOPE AI',
      tagline: 'Universal & Planetary Intelligence Platform',
      version: '0.1.0-phase1',
      phase: 'Phase 1: Foundation, Architecture & 3D Visualization PoC',
      environment: 'test',
      websocket_ready: true,
      websocket_endpoint: '/ws/telemetry',
      domains: [],
    }),
    getDatasets: vi.fn().mockResolvedValue([]),
    getModels: vi.fn().mockResolvedValue([]),
    getExperiments: vi.fn().mockResolvedValue([]),
  },
}));

// Mock Recharts ResponsiveContainer for jsdom
vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 200 }}>{children}</div>
    ),
  };
});

describe('ASTRASCOPE AI Dashboard Shell', () => {
  it('renders platform identity and 4 visualization PoC cards', async () => {
    render(<App />);
    expect(await screen.findByText(/ASTRASCOPE AI — Universal & Planetary Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText('Interactive 3D Earth')).toBeInTheDocument();
    expect(screen.getByText('3D Celestial Explorer')).toBeInTheDocument();
    expect(screen.getByText('Atmospheric Visualization')).toBeInTheDocument();
    expect(screen.getByText('Satellite Orbit Visualization')).toBeInTheDocument();
  });

  it('isolates module rendering errors with ModuleErrorBoundary instead of black screen', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const BrokenChild = () => {
      throw new Error('Simulated WebGL crash');
    };
    render(
      <ModuleErrorBoundary moduleName="Test Module">
        <BrokenChild />
      </ModuleErrorBoundary>
    );
    expect(screen.getByText(/Test Module encountered a rendering error/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated WebGL crash/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry Module/i })).toBeInTheDocument();
    spy.mockRestore();
  });
});
