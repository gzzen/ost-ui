/**
 * Sticky application topbar chrome (extracted from `AppShell`).
 *
 * Displays the OpenScientist brand button, primary navigation links (injected
 * by the parent router so this component stays route-agnostic), live backend
 * health indicator chip, and the authenticated Disconnect action.
 */
import { LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';

/** Single primary navigation link rendered inside `.nav-links`. */
export interface TopbarNavItem {
  id: string;
  label: string;
  active: boolean;
  onSelect: () => void;
}

export interface TopbarProps {
  /** Primary navigation items shown once the user is authenticated. */
  navItems: readonly TopbarNavItem[];
  /** Highlights the brand button when its target route (New Job composer) is active. */
  brandActive?: boolean;
  /** Invoked when the user clicks the OpenScientist brand mark. */
  onBrandClick: () => void;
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

/** Sticky top navigation bar displaying brand, primary nav, health chip, and disconnect control. */
export function Topbar({ navItems, brandActive = false, onBrandClick }: TopbarProps) {
  const { apiKey, baseUrl, health, checkHealth, clearApiKey } = useApp();
  const targetLabel = formatTargetLabel(baseUrl);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-left">
          <button
            type="button"
            className={`brand ${brandActive && apiKey ? 'active' : ''}`}
            onClick={onBrandClick}
            aria-current={brandActive && apiKey ? 'page' : undefined}
            title="New investigation"
          >
            <span className="brand-mark">OS</span>
            <span>OpenScientist</span>
          </button>

          {apiKey && navItems.length > 0 && (
            <nav className="nav-links" aria-label="Primary">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-btn ${item.active ? 'active' : ''}`}
                  onClick={item.onSelect}
                >
                  {item.label}
                </button>
              ))}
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
  );
}
