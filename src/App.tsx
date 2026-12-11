/**
 * Application shell and hash router (F0.6 + M2.1).
 *
 * Renders the sticky topbar (brand, primary navigation, clickable backend
 * health chip, and disconnect button) and mounts either `<AuthGate />` when
 * unauthenticated or the active top-level view (`JobsView` for `#/jobs`, or a
 * job workspace placeholder until M2.3 is added).
 */
import { useEffect, useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';
import { JobsView } from './components/JobsView';
import { CopyButton } from './components/ui';

/** Client-side hash routes currently mounted in the shell. */
type Route =
  | { page: 'jobs' }
  | { page: 'job'; jobId: string };

/** Parses `window.location.hash` into a typed `Route` (defaults to `{ page: 'jobs' }`). */
function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === 'jobs') return { page: 'jobs' };
  if (hash.startsWith('jobs/')) {
    const id = decodeURIComponent(hash.slice(5));
    if (id) return { page: 'job', jobId: id };
  }
  return { page: 'jobs' };
}

/** Updates `window.location.hash` to match `route` so browser back/forward stays in sync. */
function navigateHash(route: Route) {
  const target =
    route.page === 'job' ? `#/jobs/${encodeURIComponent(route.jobId)}` : '#/jobs';
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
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

/** Inner shell consuming `AppContext` for auth state, health status, routing, and disconnect. */
function AppShell() {
  const { apiKey, baseUrl, health, checkHealth, clearApiKey } = useApp();
  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const targetLabel = formatTargetLabel(baseUrl);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const go = (next: Route) => {
    setRoute(next);
    navigateHash(next);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <button type="button" className="brand" onClick={() => go({ page: 'jobs' })}>
              <span className="brand-mark">OS</span>
              <span>OpenScientist</span>
            </button>

            {apiKey && (
              <nav className="nav-links" aria-label="Primary">
                <button
                  type="button"
                  className={`nav-btn ${route.page === 'jobs' || route.page === 'job' ? 'active' : ''}`}
                  onClick={() => go({ page: 'jobs' })}
                >
                  Jobs
                </button>
              </nav>
            )}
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
        ) : route.page === 'jobs' ? (
          <JobsView onSelectJob={(jobId) => go({ page: 'job', jobId })} />
        ) : (
          /* Placeholder target until M2.3 (Job Workspace Shell) is mounted. */
          <section className="stack">
            <div className="page-header">
              <div className="row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => go({ page: 'jobs' })}
                >
                  <ArrowLeft size={14} />
                  Jobs
                </button>
                <h1 className="page-title mono">{route.jobId}</h1>
                <CopyButton text={route.jobId} label="Copy ID" />
              </div>
            </div>
            <div className="card card-pad">
              <p className="muted text-sm" style={{ margin: 0 }}>
                Job Workspace Shell (M2.3) is not mounted yet. Use the Jobs button above to return
                to the list.
              </p>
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
