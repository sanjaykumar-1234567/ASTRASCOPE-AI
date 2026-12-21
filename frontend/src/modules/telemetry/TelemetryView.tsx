import React, { useEffect, useRef, useState } from 'react';
import { Activity, Play, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { astrascopeApi } from '../../services/api';

interface TelemetryEvent {
  event_id: string;
  timestamp: string;
  domain: string;
  event_type: string;
  source: string;
  provenance: string;
  payload: Record<string, any>;
}

const WS_BASE =
  (import.meta.env.VITE_WS_BASE_URL as string | undefined) || 'ws://127.0.0.1:8000/ws';

export const TelemetryView: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);

  const mountedRef = useRef(true);

  const connectWs = () => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    setErrorMsg(null);
    try {
      const ws = new WebSocket(`${WS_BASE}/telemetry`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnected(true);
        setErrorMsg(null);
      };
      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnected(false);
      };
      ws.onerror = () => {
        if (!mountedRef.current) return;
        setConnected(false);
        setErrorMsg('WebSocket connection unavailable. Ensure FastAPI backend is running.');
      };
      ws.onmessage = (msg) => {
        if (!mountedRef.current) return;
        try {
          const parsed = JSON.parse(msg.data) as TelemetryEvent;
          if (!parsed || !parsed.event_id || seenIdsRef.current.has(parsed.event_id)) return;
          seenIdsRef.current.add(parsed.event_id);
          setEvents((prev) => [parsed, ...prev].slice(0, 60));
        } catch {
          // ignore non-event frames
        }
      };
    } catch (err) {
      setConnected(false);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to initialize WebSocket');
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    astrascopeApi
      .getTelemetryHistoryV3()
      .then((res) => {
        if (!mountedRef.current) return;
        const hist = (res.events || []) as TelemetryEvent[];
        hist.forEach((e) => e.event_id && seenIdsRef.current.add(e.event_id));
        setEvents(hist.slice().reverse());
      })
      .catch(() => undefined);

    connectWs();
    return () => {
      mountedRef.current = false;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, []);

  const startReplay = async () => {
    setErrorMsg(null);
    try {
      await astrascopeApi.triggerReplayV3(10);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start historical replay');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            Live Scientific Telemetry &amp; Historical Replay
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            WebSocket stream with explicit provenance tagging (real, historical_replay, model_generated, synthetic_demo) and event deduplication.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${
              connected
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connected ? 'WebSocket Connected' : 'Disconnected'}
          </span>

          {!connected && (
            <button
              type="button"
              onClick={connectWs}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reconnect
            </button>
          )}

          <button
            type="button"
            onClick={startReplay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-200"
          >
            <Play className="w-3.5 h-3.5" /> Replay UCI Historical Data
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="glass-panel rounded-xl p-3 border border-amber-500/40 bg-amber-950/20 text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      <div className="glass-panel rounded-xl p-4 overflow-x-auto">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-3">
          Telemetry Event Stream ({events.length})
        </h3>
        {events.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center">
            No telemetry events yet. Click &ldquo;Replay UCI Historical Data&rdquo; to stream stored historical observations.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-[11px] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Domain</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Provenance</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {events.map((ev) => (
                <tr key={ev.event_id}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                    {typeof ev.timestamp === 'string' ? `${ev.timestamp.slice(11, 19)}Z` : '—'}
                  </td>
                  <td className="py-2 pr-3 capitalize text-cyan-300">{ev.domain || 'system'}</td>
                  <td className="py-2 pr-3 font-mono text-slate-200">{ev.event_type || 'event'}</td>
                  <td className="py-2 pr-3">
                    <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/30 font-mono text-[10px] text-amber-200">
                      {ev.provenance || 'unknown'}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{ev.source}</td>
                  <td className="py-2 font-mono text-[11px] text-slate-400 truncate max-w-xs">
                    {JSON.stringify(ev.payload)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
