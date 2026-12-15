/**
 * Per-iteration Activity Card for the Co-Investigation timeline (M3.1).
 *
 * Composes `ThreadCard` with two interactive views powered by the unified
 * activity source (`ActivityListView` + `ActivitySummaryView`):
 * - While live activity is running within this iteration (`isLive`), defaults
 *   to `'all'` (streaming every action & lifecycle event in real time).
 * - Once the iteration moves on or completes (`isLive` flips false), defaults
 *   to `'summary'` (compact GPT-style roll-up).
 * - A header toggle lets the user switch between `'all'` and `'summary'` at any time.
 */
import { useEffect, useRef, useState } from 'react';
import { Activity, ListCollapse } from 'lucide-react';
import { ThreadCard } from '../co-investigation/ThreadCard';
import type { ActivityItem, ActivitySummary } from './activityModel';
import { ActivityListView } from './ActivityListView';
import { ActivitySummaryView } from './ActivitySummaryView';

export type ActivityCardView = 'all' | 'summary';

export interface ActivityCardProps {
  iteration: number;
  items: readonly ActivityItem[];
  summary: ActivitySummary;
  /** True while the agent is actively executing inside this iteration. */
  isLive: boolean;
  /** Live `agent_status` text when `isLive` is true. */
  liveAgentStatus?: string | null;
  loading?: boolean;
  outputChars: number;
  onOpenArtifact: (path: string) => void;
}

/** Co-Investigation timeline card toggling between live All Activities and compact Summary views. */
export function ActivityCard({
  iteration,
  items,
  summary,
  isLive,
  liveAgentStatus,
  loading = false,
  outputChars,
  onOpenArtifact,
}: ActivityCardProps) {
  const [viewOverride, setViewOverride] = useState<ActivityCardView | null>(null);
  const prevIsLiveRef = useRef<boolean>(isLive);

  // Auto-collapse from live stream to summary when this iteration finishes / advances.
  useEffect(() => {
    if (prevIsLiveRef.current && !isLive) {
      setViewOverride(null);
    }
    prevIsLiveRef.current = isLive;
  }, [isLive]);

  const activeView: ActivityCardView = viewOverride ?? (isLive ? 'all' : 'summary');
  const totalCount = Math.max(items.length, summary.totalActions + summary.totalEvents);

  const toggleView = () => {
    setViewOverride(activeView === 'all' ? 'summary' : 'all');
  };

  return (
    <ThreadCard
      tone={isLive ? 'active' : 'subtle'}
      compact
      kicker={
        isLive ? (
          <div className="row gap-xs">
            <span className="dot dot-ok dot-pulse" />
            <span className="section-label mb-0">Iteration {iteration} Activity</span>
            {liveAgentStatus && <span className="badge badge-info">{liveAgentStatus}</span>}
          </div>
        ) : (
          `Iteration ${iteration} Activity`
        )
      }
      headerActions={
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={toggleView}
          aria-pressed={activeView === 'all'}
          title={
            activeView === 'all'
              ? 'Switch to compact summary view'
              : 'Expand all actions and live events for this iteration'
          }
        >
          {activeView === 'all' ? (
            <>
              <ListCollapse size={13} />
              <span>Summary</span>
            </>
          ) : (
            <>
              <Activity size={13} />
              <span>All activities</span>
              {totalCount > 0 && <span className="tab-count">{totalCount}</span>}
            </>
          )}
        </button>
      }
    >
      {activeView === 'summary' ? (
        <ActivitySummaryView
          summary={summary}
          liveAgentStatus={isLive ? liveAgentStatus : null}
          onOpenArtifact={onOpenArtifact}
        />
      ) : (
        <ActivityListView
          items={items}
          loading={loading}
          showIteration={false}
          maxHeight={360}
          autoScroll={isLive}
          emptyTitle={
            isLive
              ? 'Waiting for first tool action or event in this iteration…'
              : 'No activities recorded for this iteration.'
          }
          outputChars={outputChars}
          onOpenArtifact={onOpenArtifact}
        />
      )}
    </ThreadCard>
  );
}
