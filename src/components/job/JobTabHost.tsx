/**
 * Pluggable sub-navigation tab host for Level 3–4 job workspace panels (M2.3).
 *
 * Decouples the workspace shell from individual panel implementations: Level 3–4
 * modules (Co-Investigation, Discovery, Stages, Events, Artifacts, Report, Shares)
 * mount simply by registering a `JobTabDefinition`.
 */
import type { ReactNode } from 'react';
import type { JobKnowledgeResponse } from '../../api/types/knowledge';
import type { EventStreamStatus } from '../../hooks/useJobEventStream';

/** Descriptor for a single panel mounted inside `JobTabHost`. */
export interface JobTabDefinition {
  id: string;
  label: string;
  /** Optional numeric badge displayed beside the tab label. */
  count?: number;
  /** Optional live pulsing status dot displayed before the tab label. */
  dotTone?: 'ok' | 'warn';
  /** Lazy panel renderer invoked only when this tab is active. */
  render: () => ReactNode;
}

export interface JobTabHostProps {
  tabs: readonly JobTabDefinition[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  /** Live telemetry shown in the empty-host placeholder before Level 3–4 panels are added. */
  streamState: EventStreamStatus;
  eventCount: number;
  knowledge: JobKnowledgeResponse | null;
}

/** Renders the horizontal tab bar and the currently active panel (or a live placeholder if no tabs are registered). */
export function JobTabHost({
  tabs,
  activeTabId,
  onSelectTab,
  streamState,
  eventCount,
  knowledge,
}: JobTabHostProps) {
  if (tabs.length === 0) {
    return (
      <div className="card card-pad stack">
        <div className="row-between">
          <h2 className="card-title">Investigation Panels</h2>
          <span className="badge badge-neutral">
            <span
              className={`dot ${
                streamState === 'streaming'
                  ? 'dot-ok dot-pulse'
                  : streamState === 'error'
                    ? 'dot-err'
                    : 'dot-warn'
              }`}
            />
            SSE: {streamState}
          </span>
        </div>

        <p className="text-sm muted" style={{ margin: 0 }}>
          Job Workspace Shell (M2.3) is live and orchestrating job metadata, stages, knowledge,
          and SSE events. Level 3–4 panels (Co-Investigation, Discovery, Stages, Events, Artifacts)
          will mount in this tab host as they are added.
        </p>

        <div className="kv-grid" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div>
            <div className="kv-label">SSE Events</div>
            <div className="kv-value mono">{eventCount}</div>
          </div>
          <div>
            <div className="kv-label">Hypotheses</div>
            <div className="kv-value mono">{knowledge?.hypotheses.length ?? '—'}</div>
          </div>
          <div>
            <div className="kv-label">Findings</div>
            <div className="kv-value mono">{knowledge?.findings.length ?? '—'}</div>
          </div>
          <div>
            <div className="kv-label">Visualizations</div>
            <div className="kv-value mono">{knowledge?.visualizations.length ?? '—'}</div>
          </div>
          <div>
            <div className="kv-label">Summaries</div>
            <div className="kv-value mono">{knowledge?.iteration_summaries.length ?? '—'}</div>
          </div>
        </div>
      </div>
    );
  }

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  return (
    <div>
      <div className="tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab.id === tab.id}
            className={`tab ${activeTab.id === tab.id ? 'active' : ''}`}
            onClick={() => onSelectTab(tab.id)}
          >
            {tab.dotTone && <span className={`dot dot-${tab.dotTone} dot-pulse`} />}
            {tab.label}
            {tab.count != null && tab.count > 0 && (
              <span className="tab-count">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {activeTab.render()}
    </div>
  );
}
