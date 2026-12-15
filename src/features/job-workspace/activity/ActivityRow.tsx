/**
 * Shared expandable row for a single `ActivityItem` (either an analysis action
 * from `/actions` or a lifecycle SSE frame from `/events`).
 *
 * Rendered identically inside both Co-Investigation `ActivityCard` and
 * Discovery `ActivitySection`.
 */
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Radio,
  Search,
  Terminal,
} from 'lucide-react';
import { CopyButton } from '@/components/ui';
import { formatTimeOnly } from '@/utils/format';
import {
  eventBadgeClass,
  formatExecTime,
  type ActivityItem,
} from './activityModel';
import './activity.css';

export interface ActivityRowProps {
  item: ActivityItem;
  expanded: boolean;
  onToggle: () => void;
  /** Shows `Iter N` pill (useful in All-Iterations Discovery view; omitted in single-iteration cards). */
  showIteration?: boolean;
  outputChars: number;
  onExpandOutputLimit?: () => void;
  onOpenArtifact: (path: string) => void;
}

/** Renders one expandable action or SSE event row with inline artifact links and details. */
export function ActivityRow({
  item,
  expanded,
  onToggle,
  showIteration = true,
  outputChars,
  onExpandOutputLimit,
  onOpenArtifact,
}: ActivityRowProps) {
  const execLabel = formatExecTime(item.executionTime);

  const hasDetails =
    item.source === 'event'
      ? Object.keys(item.event.data || {}).length > 0
      : Boolean(item.action.code) ||
        Boolean(item.action.query) ||
        item.action.output !== null ||
        Object.keys(item.action.extra || {}).length > 0 ||
        (item.action.action === 'execute_code' && outputChars > 0);

  return (
    <div className="activity-row">
      <div
        className={`activity-row-header ${hasDetails ? 'activity-row-clickable' : ''}`}
        onClick={() => hasDetails && onToggle()}
        role={hasDetails ? 'button' : undefined}
        tabIndex={hasDetails ? 0 : undefined}
        aria-expanded={hasDetails ? expanded : undefined}
        onKeyDown={
          hasDetails
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggle();
                }
              }
            : undefined
        }
      >
        <span className="subtle" style={{ width: 14, display: 'inline-flex', flexShrink: 0 }}>
          {hasDetails ? (
            expanded ? (
              <ChevronDown size={13} />
            ) : (
              <ChevronRight size={13} />
            )
          ) : null}
        </span>

        {showIteration && item.iteration != null && (
          <span className="badge badge-neutral">Iter {item.iteration}</span>
        )}

        <span className="mono text-xs muted">{formatTimeOnly(item.ts)}</span>

        {item.source === 'action' ? (
          <>
            <span
              className={`badge ${
                !item.success
                  ? 'badge-danger'
                  : item.label === 'execute_code'
                    ? 'badge-info'
                    : item.label === 'search_pubmed'
                      ? 'badge-warn'
                      : 'badge-neutral'
              }`}
            >
              {item.label === 'execute_code' && <Terminal size={10} />}
              {item.label === 'search_pubmed' && <Search size={10} />}
              {item.label}
            </span>

            {item.success ? (
              <CheckCircle2 size={13} style={{ color: 'var(--success-ink)', flexShrink: 0 }} />
            ) : (
              <AlertCircle size={13} style={{ color: 'var(--danger-ink)', flexShrink: 0 }} />
            )}

            {execLabel && (
              <span className="row text-xs subtle mono" style={{ gap: 3 }}>
                <Clock size={11} />
                {execLabel}
              </span>
            )}

            {item.action.results_count != null && (
              <span className="badge badge-neutral">{item.action.results_count} results</span>
            )}
          </>
        ) : (
          <>
            <span className={`badge ${eventBadgeClass(item.label)}`}>
              <Radio size={10} />
              {item.label}
            </span>
            {item.event.plugin && (
              <span className="badge badge-info">{item.event.plugin}</span>
            )}
            {item.event.hook && (
              <span className="mono text-xs subtle">{item.event.hook}</span>
            )}
            <span className="mono text-xs subtle">
              {item.event.ephemeral ? 'live' : `#${item.event.seq}`}
            </span>
          </>
        )}

        {item.summary && <span className="text-xs activity-row-summary">{item.summary}</span>}
      </div>

      {item.artifactPaths.length > 0 && (
        <div className="row gap-xs activity-row-indent">
          {item.artifactPaths.map((p) => (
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
        </div>
      )}

      {expanded && hasDetails && item.source === 'action' && (
        <div className="stack gap-md activity-row-indent">
          {item.action.query && (
            <div>
              <div className="section-label" style={{ marginBottom: 4 }}>
                Query
              </div>
              <div className="code-block" style={{ marginTop: 0 }}>
                {item.action.query}
              </div>
            </div>
          )}

          {item.action.code && (
            <div>
              <div className="row-between" style={{ marginBottom: 4 }}>
                <div className="section-label mb-0">Code</div>
                <CopyButton text={item.action.code} label="Copy code" />
              </div>
              <pre className="code-block activity-code-scroll">{item.action.code}</pre>
            </div>
          )}

          {item.action.output !== null ? (
            <div>
              <div className="row-between" style={{ marginBottom: 4 }}>
                <div className="row gap-sm">
                  <div className="section-label mb-0">Output</div>
                  {item.action.output_truncated && (
                    <span className="badge badge-warn">truncated at {outputChars} chars</span>
                  )}
                </div>
                <div className="row gap-xs">
                  {item.action.output_truncated && onExpandOutputLimit && outputChars < 50000 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onExpandOutputLimit}
                    >
                      Load more output
                    </button>
                  )}
                  <CopyButton text={item.action.output} />
                </div>
              </div>
              <pre className="code-block activity-code-scroll">
                {item.action.output || '(empty output)'}
              </pre>
            </div>
          ) : (
            item.action.action === 'execute_code' &&
            outputChars > 0 && (
              <div className="text-xs subtle">
                Execution output unavailable (empty or withheld for public viewers via RLS).
              </div>
            )
          )}

          {Object.keys(item.action.extra || {}).length > 0 && (
            <div>
              <div className="section-label" style={{ marginBottom: 4 }}>
                Additional Fields
              </div>
              <pre className="code-block" style={{ marginTop: 0 }}>
                {JSON.stringify(item.action.extra, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {expanded && hasDetails && item.source === 'event' && (
        <div className="stack gap-xs activity-row-indent">
          <div className="row-between">
            <span className="section-label mb-0">
              Event Payload
              {item.event.revision_round != null ? ` · Round ${item.event.revision_round}` : ''}
            </span>
            <CopyButton text={JSON.stringify(item.event.data, null, 2)} label="Copy JSON" />
          </div>
          <pre className="code-block activity-code-scroll">
            {JSON.stringify(item.event.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
