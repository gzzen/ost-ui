/**
 * Minimal Level 0 application shell (F0.6).
 *
 * Renders the sticky topbar (brand, empty primary nav slot, clickable backend
 * health chip, and disconnect button) plus either `<AuthGate />` when signed
 * out or a minimal placeholder workspace card ready for Level 2 feature pages.
 */
import { LogOut } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';

/** Displays only the key name prefix before `:` so the secret never renders in the UI. */
function maskKeyName(apiKey: string): string {
  const colonIdx = apiKey.indexOf(':');
  if (colonIdx > 0) return `${apiKey.slice(0, colonIdx)}:••••`;
  return '••••';
}

/** Derives a compact display host label from the configured API base URL. */
function formatTargetLabel(baseUrl: string): string {
  if (baseUrl === '/api/v1') return 'localhost:8080';
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}

/** Inner shell consuming `AppContext` for auth state, health status, and disconnect action. */
function AppShell() {
  const { apiKey, baseUrl, health, checkHealth, clearApiKey } = useApp();
  const targetLabel = formatTargetLabel(baseUrl);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <span className="brand" style={{ cursor: 'default' }}>
              <span className="brand-mark">OS</span>
              <span>OpenScientist</span>
            </span>

            {/* Empty primary navigation slot reserved for Level 2 top-level pages. */}
            {apiKey && <nav className="nav-links" aria-label="Primary" />}
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="health-chip"
              onClick={() => void checkHealth()}
              title={
                health.status === 'error'
                  ? `API unreachable: ${health.message} (click to retry)`
                  : 'Click to re-check GET /api/v1/health'
              }
            >
              <span
                className={`dot ${
                  health.status === 'ok'
                    ? 'dot-ok'
                    : health.status === 'checking'
                      ? 'dot-warn dot-pulse'
                      : 'dot-err'
                }`}
              />
              {health.status === 'ok'
                ? `${targetLabel} · ${health.data.version}`
                : health.status === 'checking'
                  ? 'checking…'
                  : 'offline'}
            </button>

            {apiKey && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearApiKey}
                title="Clear stored API key and disconnect"
              >
                <LogOut size={13} />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-container">
        {!apiKey ? (
          <AuthGate />
        ) : (
          /* Placeholder workspace slot ready to mount Level 2 views (Jobs, Skills, Settings). */
          <section className="stack">
            <div className="page-header">
              <div>
                <h1 className="page-title">Workspace</h1>
                <p className="page-subtitle">
                  Level 0 starter frame connected and ready for feature modules.
                </p>
              </div>
              <span className="badge badge-success">Connected</span>
            </div>

            <div className="card card-pad stack">
              <div className="kv-grid">
                <div>
                  <div className="kv-label">Endpoint</div>
                  <div className="kv-value mono">{baseUrl}</div>
                </div>
                <div>
                  <div className="kv-label">API Key</div>
                  <div className="kv-value mono">{maskKeyName(apiKey)}</div>
                </div>
                <div>
                  <div className="kv-label">Backend Health</div>
                  <div className="kv-value mono">
                    {health.status === 'ok'
                      ? `${health.data.status} (v${health.data.version})`
                      : health.status === 'checking'
                        ? 'checking…'
                        : health.message}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/** Root component wrapping `AppShell` with `AppProvider`. */
export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
