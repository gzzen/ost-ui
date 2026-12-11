/**
 * Live SSE stream status & agent activity bar for the Discovery Dashboard (M3.2).
 */
import { Pause, Play, RefreshCw, Sparkles } from 'lucide-react';
import type { KnowledgeUpdatedEvent } from '../../../api/types/knowledge';
import type { EventStreamStatus } from '../../../hooks/useJobEventStream';
import { formatRelativeTime, formatTimeOnly, formatTimestamp } from '../../../utils/format';

export interface DiscoveryStreamBarProps {
  streamState: EventStreamStatus;
  liveAgentStatus: string | null;
  agentStatusUpdatedAt: string | null;
  lastKnowledgeUpdate: KnowledgeUpdatedEvent | null;
  isJobActive: boolean;
  onPauseStream: () => void;
  onResumeStream: () => void;
  onRefreshKnowledge: () => void;
}

/** Compact live-status card showing SSE stream state, current agent step, controls, and latest delta keys. */
export function DiscoveryStreamBar({
  streamState,
  liveAgentStatus,
  agentStatusUpdatedAt,
  lastKnowledgeUpdate,
  isJobActive,
  onPauseStream,
  onResumeStream,
  onRefreshKnowledge,
}: DiscoveryStreamBarProps) {
  const badgeTone =
    streamState === 'streaming'
      ? 'badge-success'
      : streamState === 'error'
        ? 'badge-danger'
        : streamState === 'connecting'
          ? 'badge-info'
          : 'badge-neutral';

  return (
    <div className="card card-pad stack" style={{ gap: 10, padding: '12px 16px' }}>
      <div className="row-between">
        <div className="row" style={{ gap: 8 }}>
          <span className={`badge ${badgeTone}`}>
            {streamState === 'streaming' && <span className="dot dot-ok dot-pulse" />}
            {streamState === 'streaming' ? 'live stream' : `stream: ${streamState}`}
          </span>

          {liveAgentStatus && (
            <span className="text-sm" style={{ fontWeight: 500 }}>
              {liveAgentStatus}
            </span>
          )}

          {agentStatusUpdatedAt && (
            <span
              className="text-xs subtle mono"
              title={formatTimestamp(agentStatusUpdatedAt)}
            >
              {formatRelativeTime(agentStatusUpdatedAt)}
            </span>
          )}
        </div>

        <div className="row" style={{ gap: 6 }}>
          {isJobActive &&
            (streamState === 'streaming' || streamState === 'connecting' ? (
              <button type="button" className="btn btn-sm" onClick={onPauseStream}>
                <Pause size={12} /> Pause
              </button>
            ) : (
              <button type="button" className="btn btn-sm" onClick={onResumeStream}>
                <Play size={12} /> Resume
              </button>
            ))}

          <button
            type="button"
            className="btn btn-sm"
            onClick={onRefreshKnowledge}
            title="Refresh knowledge state"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </div>

      {lastKnowledgeUpdate && lastKnowledgeUpdate.changed.length > 0 && (
        <div
          className="row text-xs"
          style={{
            gap: 6,
            borderTop: '1px solid var(--border)',
            paddingTop: 8,
          }}
        >
          <Sparkles size={12} className="muted" />
          <span className="muted">
            Latest SSE update ({formatTimeOnly(lastKnowledgeUpdate.ts)}):
          </span>
          {lastKnowledgeUpdate.changed.map((key) => (
            <span key={key} className="badge badge-info">
              {key}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
