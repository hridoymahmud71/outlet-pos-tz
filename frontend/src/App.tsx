import { useCallback, useEffect, useState } from 'react';

interface HealthResponse {
  status: number;
  message: string;
  data?: { api: 'up'; database: 'up' | 'down'; time: string };
}

type CheckState =
  | { kind: 'loading' }
  | { kind: 'ok'; body: HealthResponse }
  | { kind: 'error'; message: string };

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

function StatusRow({ label, up }: { label: string; up: boolean }) {
  return (
    <li className="status-row">
      <span>{label}</span>
      <span className={up ? 'badge badge-up' : 'badge badge-down'}>
        {up ? 'up' : 'down'}
      </span>
    </li>
  );
}

export default function App() {
  const [state, setState] = useState<CheckState>({ kind: 'loading' });

  const check = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/health`);
      const body = (await response.json()) as HealthResponse;
      setState({ kind: 'ok', body });
    } catch {
      setState({ kind: 'error', message: 'API not reachable' });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <main className="page">
      <section className="card">
        <h1>OutletPOS</h1>
        <p className="muted">Local stack check</p>

        <ul className="status-list">
          <StatusRow label="Frontend" up />
          <StatusRow
            label="API"
            up={state.kind === 'ok' && state.body.data?.api === 'up'}
          />
          <StatusRow
            label="Database"
            up={state.kind === 'ok' && state.body.data?.database === 'up'}
          />
        </ul>

        <p className="muted">
          {state.kind === 'loading' && 'Checking…'}
          {state.kind === 'error' && state.message}
          {state.kind === 'ok' &&
            `${state.body.message} · ${state.body.data?.time ?? ''}`}
        </p>

        <button type="button" onClick={() => void check()}>
          Check again
        </button>
      </section>
    </main>
  );
}
