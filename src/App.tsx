/**
 * Application shell and hash router (F0.6 + M2.1).
 *
 * Coordinates hash-based client routing (`#/jobs`, `#/jobs/:jobId`), passes
 * primary navigation entries to `<Topbar />`, and renders either `<AuthGate />`
 * when unauthenticated or the active top-level view.
 */
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';
import { JobsView } from './components/JobsView';
import { Topbar, type TopbarNavItem } from './components/Topbar';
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

/** Inner shell coordinating auth gating, topbar navigation, and active route rendering. */
function AppShell() {
  const { apiKey } = useApp();
  const [route, setRoute] = useState<Route>(() => parseHashRoute());

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const go = (next: Route) => {
    setRoute(next);
    navigateHash(next);
  };

  const navItems: TopbarNavItem[] = [
    {
      id: 'jobs',
      label: 'Jobs',
      active: route.page === 'jobs' || route.page === 'job',
      onSelect: () => go({ page: 'jobs' }),
    },
  ];

  return (
    <div className="app-shell">
      <Topbar navItems={navItems} onBrandClick={() => go({ page: 'jobs' })} />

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
