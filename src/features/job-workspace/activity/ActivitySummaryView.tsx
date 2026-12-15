/**
 * Shared compact summary view for a slice of unified activity (actions + SSE events).
 *
 * Used both as the collapsed "Summary" mode of Co-Investigation's `ActivityCard`
 * and as the top roll-up strip in Discovery's `ActivitySection`.
 */
import { AlertCircle, Clock, ExternalLink } from 'lucide-react';
import { formatExecTime, type ActivitySummary } from './activityModel';
import './activity.css';

export interface ActivitySummaryViewProps {
  summary: ActivitySummary;
  /** Optional live `agent_status` string shown when an iteration is actively streaming. */
  liveAgentStatus?: string | null;
  /** Shows the latest activity line below the count chips (useful in Co-Investigation cards). */
  showLatestLine?: boolean;
  /** Shows inline quick-open buttons for artifacts produced in this slice. */
  showArtifacts?: boolean;
  onOpenArtifact?: (path: string) => void;
}

/** Renders at-a-glance activity counts, execution time, latest status, and artifact links. */
export function ActivitySummaryView({
  summary,
  liveAgentStatus,
  showLatestLine = true,
  showArtifacts = true,
  onOpenArtifact,
}: ActivitySummaryViewProps) {
  const execLabel = formatExecTime(summary.totalExecSeconds > 0 ? summary.totalExecSeconds : null);

  return (
    <div className="activity-summary-strip">
      <div className="row gap-xs">
        <span className="text-xs muted">
          {summary.totalActions} {summary.totalActions === 1 ? 'action' : 'actions'}
          {summary.totalEvents > 0 &&
            ` · ${summary.totalEvents} ${summary.totalEvents === 1 ? 'event' : 'events'}`}
        </span>

        {execLabel && (
          <span className="row text-xs subtle mono" style={{ gap: 3 }}>
            <Clock size={11} />
            {execLabel}
          </span>
        )}

        {summary.failedCount > 0 && (
          <span className="badge badge-danger">
            <AlertCircle size={10} />
            {summary.failedCount} failed
          </span>
        )}

        {summary.countsByType.map(([type, count]) => (
          <span key={type} className="badge badge-neutral mono">
            {type}: {count}
          </span>
        ))}
      </div>

      {showLatestLine && (liveAgentStatus || summary.latestItem) && (
        <div className="activity-latest-line text-xs">
          <span className="subtle" style={{ flexShrink: 0 }}>
            {liveAgentStatus ? 'Now:' : 'Latest:'}
          </span>
          <span className="activity-latest-text">
            {liveAgentStatus
              ? liveAgentStatus
              : `${summary.latestItem!.label}${
                  summary.latestItem!.summary ? ` — ${summary.latestItem!.summary}` : ''
                }`}
          </span>
        </div>
      )}

      {showArtifacts && summary.artifactPaths.length > 0 && onOpenArtifact && (
        <div className="row gap-xs">
          <span className="text-xs subtle">Artifacts:</span>
          {summary.artifactPaths.slice(0, 6).map((p) => (
            <button
              key={p}
              type="button"
              className="btn btn-ghost btn-sm mono"
              style={{ height: 22, fontSize: 11, padding: '0 6px' }}
              onClick={() => onOpenArtifact(p)}
            >
              {p} <ExternalLink size={11} />
            </button>
          ))}
          {summary.artifactPaths.length > 6 && (
            <span className="text-xs subtle">+{summary.artifactPaths.length - 6} more</span>
          )}
        </div>
      )}
    </div>
  );
}
