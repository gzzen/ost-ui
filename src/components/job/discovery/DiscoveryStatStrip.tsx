/**
 * 6-card live counts strip for the Discovery Dashboard (M3.2).
 *
 * Imports the opt-in feature stylesheet `src/styles/features/discovery.css`
 * directly so `.stat-strip` / `.stat-card*` styles load only when M3.2 is mounted.
 */
import type { ReactNode } from 'react';
import '../../../styles/features/discovery.css';
import type { KnowledgeChangedKey } from '../../../api/types/knowledge';
import type { EventStreamStatus } from '../../../hooks/useJobEventStream';
import type { DiscoverySectionId } from './DiscoveryToolbar';

export interface DiscoveryStatItem {
  target: DiscoverySectionId;
  label: string;
  count: number;
  changedKey: KnowledgeChangedKey;
  /** Optional icon rendered to the left of the stat card label. */
  icon?: ReactNode;
}

export interface DiscoveryStatStripProps {
  items: readonly DiscoveryStatItem[];
  recentlyChanged: ReadonlySet<KnowledgeChangedKey>;
  streamState: EventStreamStatus;
  onSelectSection: (section: DiscoverySectionId) => void;
}

/** Interactive 6-metric strip highlighting collections updated in the latest SSE delta. */
export function DiscoveryStatStrip({
  items,
  recentlyChanged,
  streamState,
  onSelectSection,
}: DiscoveryStatStripProps) {
  return (
    <div className="stat-strip">
      {items.map((item) => {
        const hot = recentlyChanged.has(item.changedKey) && streamState === 'streaming';
        return (
          <button
            key={item.target}
            type="button"
            className={`stat-card ${hot ? 'stat-card-hot' : ''}`}
            onClick={() => onSelectSection(item.target)}
          >
            <div className="row-between" style={{ width: '100%', flexWrap: 'nowrap' }}>
              <span className="row" style={{ gap: 5, flexWrap: 'nowrap' }}>
                {item.icon && <span className="stat-card-icon">{item.icon}</span>}
                <span className="kv-label">{item.label}</span>
              </span>
              {hot && <span className="dot dot-ok dot-pulse" />}
            </div>
            <div className="stat-card-num mono">{item.count}</div>
          </button>
        );
      })}
    </div>
  );
}
