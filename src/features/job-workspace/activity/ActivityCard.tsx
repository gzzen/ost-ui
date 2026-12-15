/**
 * Per-iteration Activity Card for the Co-Investigation timeline (M3.1).
 *
 * Composes `ThreadCard` around `ActivityListView` to display the chronological
 * stream of analysis actions and lifecycle SSE events for one iteration.
 */
import { ThreadCard } from '../co-investigation/ThreadCard';
import type { ActivityItem } from './activityModel';
import { ActivityListView } from './ActivityListView';

export interface ActivityCardProps {
  iteration: number;
  items: readonly ActivityItem[];
  /** True while the agent is actively executing inside this iteration. */
  isLive: boolean;
  /** Live `agent_status` text when `isLive` is true. */
  liveAgentStatus?: string | null;
  loading?: boolean;
  outputChars: number;
  onOpenArtifact: (path: string) => void;
}

/** Co-Investigation timeline card rendering all actions and live events for an iteration. */
export function ActivityCard({
  iteration,
  items,
  isLive,
  liveAgentStatus,
  loading = false,
  outputChars,
  onOpenArtifact,
}: ActivityCardProps) {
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
    >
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
    </ThreadCard>
  );
}
