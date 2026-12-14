/**
 * Application shell and hash router (F0.6 + New Jobs + M2.1 + M2.3).
 *
 * Coordinates hash-based client routing (`#/`, `#/jobs`, `#/jobs/:jobId`),
 * passes primary navigation entries (`+ New Jobs`, `Jobs`) to `<Topbar />`, and
 * renders either `<AuthGate />` when unauthenticated or the active page.
 */
import { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthGate } from './components/AuthGate';
import { buildJobTabs, JobDetailView } from './components/job';
import { JobsView } from './components/jobs';
import { NewJobView } from './components/new-job';
import { Topbar, type TopbarNavItem } from './components/Topbar';

/** Client-side hash routes currently mounted in the shell. */
type Route =
  | { page: 'new-job' }
  | { page: 'jobs' }
  | { page: 'job'; jobId: string };

/** Parses `window.location.hash` into a typed `Route` (defaults to `{ page: 'new-job' }`). */
function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === 'new' || hash === 'home') return { page: 'new-job' };
  if (hash === 'jobs') return { page: 'jobs' };
  if (hash.startsWith('jobs/')) {
    const id = decodeURIComponent(hash.slice(5));
    if (id) return { page: 'job', jobId: id };
  }
  return { page: 'new-job' };
}

/** Updates `window.location.hash` to match `route` so browser back/forward stays in sync. */
function navigateHash(route: Route) {
  let target = '#/';
  if (route.page === 'jobs') target = '#/jobs';
  else if (route.page === 'job') target = `#/jobs/${encodeURIComponent(route.jobId)}`;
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
      id: 'new-job',
      label: '+ New Jobs',
      active: route.page === 'new-job',
      onSelect: () => go({ page: 'new-job' }),
    },
    {
      id: 'jobs',
      label: 'Jobs',
      active: route.page === 'jobs' || route.page === 'job',
      onSelect: () => go({ page: 'jobs' }),
    },
  ];

  return (
    <div className="app-shell">
      <Topbar navItems={navItems} onBrandClick={() => go({ page: 'new-job' })} />

      <main className="main-container">
        {!apiKey ? (
          <AuthGate />
        ) : route.page === 'new-job' ? (
          <NewJobView onCreated={(created) => go({ page: 'job', jobId: created.id })} />
        ) : route.page === 'jobs' ? (
          <JobsView
            onSelectJob={(jobId) => go({ page: 'job', jobId })}
            onRequestCreate={() => go({ page: 'new-job' })}
          />
        ) : (
          <JobDetailView
            jobId={route.jobId}
            onBack={() => go({ page: 'jobs' })}
            buildTabs={buildJobTabs}
          />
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
