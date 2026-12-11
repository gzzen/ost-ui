/**
 * Sub-activity section selector and iteration filter toolbar for Discovery (M3.2).
 */
import type { ReactNode } from 'react';
import type { KnowledgeChangedKey } from '../../../api/types/knowledge';
import type { EventStreamStatus } from '../../../hooks/useJobEventStream';

/** Identifiers for the 6 pluggable Discovery sub-views (M3.2a–M3.2f). */
export type DiscoverySectionId =
  | 'summaries'
  | 'hypotheses'
  | 'findings'
  | 'actions'
  | 'literature'
  | 'visualizations';

/** Active Discovery view mode: unified `'all'` or one focused sub-view. */
export type DiscoveryViewMode = 'all' | DiscoverySectionId;

/** Pill metadata rendered in the Discovery section selector. */
export interface DiscoverySectionTabItem {
  id: DiscoveryViewMode;
  label: string;
  count?: number;
  changedKey?: KnowledgeChangedKey;
  icon: ReactNode;
}

export interface DiscoveryToolbarProps {
  sectionTabs: readonly DiscoverySectionTabItem[];
  activeSection: DiscoveryViewMode;
  onSelectSection: (section: DiscoveryViewMode) => void;
  availableIterations: readonly number[];
  selectedIteration: number | null;
  onSelectIteration: (iteration: number | null) => void;
  recentlyChanged: ReadonlySet<KnowledgeChangedKey>;
  streamState: EventStreamStatus;
}

/** Dual pill bar: left selects unified vs. focused section, right filters by iteration. */
export function DiscoveryToolbar({
  sectionTabs,
  activeSection,
  onSelectSection,
  availableIterations,
  selectedIteration,
  onSelectIteration,
  recentlyChanged,
  streamState,
}: DiscoveryToolbarProps) {
  return (
    <div className="toolbar" style={{ marginBottom: 0 }}>
      <div className="pill-group" role="group" aria-label="Discovery sections">
        {sectionTabs.map((tab) => {
          const highlighted =
            tab.changedKey != null &&
            recentlyChanged.has(tab.changedKey) &&
            streamState === 'streaming';
          return (
            <button
              key={tab.id}
              type="button"
              className={`pill ${activeSection === tab.id ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() => onSelectSection(tab.id)}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count != null && <span className="tab-count">{tab.count}</span>}
              {highlighted && <span className="dot dot-ok dot-pulse" title="Updated via SSE" />}
            </button>
          );
        })}
      </div>

      {availableIterations.length > 0 && (
        <div className="pill-group" role="group" aria-label="Filter by iteration">
          <button
            type="button"
            className={`pill ${selectedIteration === null ? 'active' : ''}`}
            onClick={() => onSelectIteration(null)}
          >
            All Iters
          </button>
          {availableIterations.map((iter) => (
            <button
              key={iter}
              type="button"
              className={`pill mono ${selectedIteration === iter ? 'active' : ''}`}
              onClick={() => onSelectIteration(iter)}
            >
              Iter {iter}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
