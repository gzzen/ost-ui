/**
 * Discovery Actions & Live Events sub-view (M3.2f).
 *
 * Reuses `useActivitySource`, `ActivitySummaryView`, and `ActivityListView` so
 * Discovery's Actions section is a direct filterable/paginated view over the
 * exact same unified activity source as Co-Investigation's `ActivityCard`.
 *
 * Respects Discovery's active iteration filter:
 * - `selectedIteration === null` (`All Iterations`): interleaves all iterations
 *   and job-level SSE events together.
 * - `selectedIteration === N`: scopes both `/actions` and SSE events to Iteration `N`.
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { JobEvent } from '@/api/types/pipeline';
import { ErrorBanner } from '@/components/ui';
import type { DiscoverySectionSlot } from '../discovery/discoverySections';
import type { ActivitySourceFilter } from './activityModel';
import { ActivityListView } from './ActivityListView';
import { ActivitySummaryView } from './ActivitySummaryView';
import { useActivitySource } from './useActivitySource';

export interface ActivitySectionProps {
  jobId: string;
  /** Active iteration filter from `DiscoveryToolbar` (`null` = All Iterations). */
  iteration: number | null;
  events: readonly JobEvent[];
  actionCounts: Record<string, Record<string, number>>;
  actionsSignal: number;
  isLive: boolean;
  /** True when rendered inside Discovery's unified `'all'` overview. */
  compact?: boolean;
  onViewAll?: () => void;
  onOpenArtifact: (path: string) => void;
}

const SOURCE_OPTIONS: ReadonlyArray<{ id: ActivitySourceFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'actions', label: 'Actions' },
  { id: 'events', label: 'Events' },
];

/** Filterable, paginated unified activity view for Discovery (M3.2f). */
export function ActivitySection({
  jobId,
  iteration,
  events,
  actionCounts,
  actionsSignal,
  isLive,
  compact = false,
  onViewAll,
  onOpenArtifact,
}: ActivitySectionProps) {
  const pageSize = compact ? 12 : 50;

  const [sourceFilter, setSourceFilter] = useState<ActivitySourceFilter>('all');
  const [actionType, setActionType] = useState<string>('');
  const [includeRawEvents, setIncludeRawEvents] = useState<boolean>(false);
  const [outputChars, setOutputChars] = useState<number>(2000);
  const [offset, setOffset] = useState<number>(0);
  const [followLatest, setFollowLatest] = useState<boolean>(() => compact || isLive);

  // Reset pagination whenever iteration or filters change while not following latest.
  useEffect(() => {
    if (!followLatest) setOffset(0);
  }, [iteration, actionType, sourceFilter, followLatest]);

  const {
    items,
    summary,
    aggregatedCounts,
    totalActions,
    resolvedOffset,
    loading,
    error,
    clearError,
    refresh,
  } = useActivitySource({
    jobId,
    iteration,
    events,
    actionCounts,
    actionsSignal,
    isLive,
    actionType: sourceFilter === 'events' ? '' : actionType,
    sourceFilter,
    includeRawEvents,
    outputChars,
    pageSize,
    offset,
    followLatest,
    enabled: sourceFilter !== 'events',
  });

  const sortedActionTypes = useMemo(
    () => Object.entries(aggregatedCounts).sort((a, b) => b[1] - a[1]),
    [aggregatedCounts],
  );
  const allActionCount = useMemo(
    () => Object.values(aggregatedCounts).reduce((sum, n) => sum + n, 0),
    [aggregatedCounts],
  );

  // In compact overview mode, show the newest 10 items in reverse-chronological order.
  const displayItems = useMemo(
    () => (compact ? [...items].slice(-10).reverse() : items),
    [items, compact],
  );

  const showActionControls = sourceFilter !== 'events';
  const showEventControls = sourceFilter !== 'actions';

  return (
    <div className="stack gap-md">
      {!compact && (
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="row gap-sm">
            <div className="pill-group" role="group" aria-label="Activity source">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`pill ${sourceFilter === opt.id ? 'active' : ''}`}
                  onClick={() => {
                    setSourceFilter(opt.id);
                    if (opt.id === 'events') setActionType('');
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {showActionControls && sortedActionTypes.length > 0 && (
              <div className="pill-group" role="group" aria-label="Filter by action type">
                <button
                  type="button"
                  className={`pill ${actionType === '' ? 'active' : ''}`}
                  onClick={() => setActionType('')}
                >
                  All types ({allActionCount})
                </button>
                {sortedActionTypes.map(([type, count]) => (
                  <button
                    key={type}
                    type="button"
                    className={`pill mono ${actionType === type ? 'active' : ''}`}
                    onClick={() => setActionType(actionType === type ? '' : type)}
                  >
                    {type} ({count})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="row gap-sm">
            {showEventControls && (
              <label className="checkbox-row text-xs muted">
                <input
                  type="checkbox"
                  checked={includeRawEvents}
                  onChange={(e) => setIncludeRawEvents(e.target.checked)}
                />
                raw SSE
              </label>
            )}

            {showActionControls && (
              <>
                <label className="row text-xs muted" style={{ gap: 4 }}>
                  Output:
                  <select
                    className="select select-sm mono"
                    style={{ width: 'auto' }}
                    value={outputChars}
                    onChange={(e) => setOutputChars(Number(e.target.value))}
                  >
                    <option value={2000}>2k chars</option>
                    <option value={10000}>10k chars</option>
                    <option value={50000}>50k chars</option>
                    <option value={0}>omit</option>
                  </select>
                </label>

                <label className="checkbox-row text-xs muted">
                  <input
                    type="checkbox"
                    checked={followLatest}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setFollowLatest(next);
                      if (!next) setOffset(0);
                    }}
                  />
                  follow latest
                </label>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={refresh}
                  title="Refresh actions"
                >
                  <RefreshCw size={12} />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <ActivitySummaryView
        summary={summary}
        showLatestLine={false}
        showArtifacts={false}
      />

      <ErrorBanner message={error} onDismiss={clearError} />

      <ActivityListView
        items={displayItems}
        loading={loading}
        showIteration={iteration === null}
        framed
        outputChars={outputChars}
        onExpandOutputLimit={
          !compact
            ? () => setOutputChars((prev) => (prev < 10000 ? 10000 : 50000))
            : undefined
        }
        onOpenArtifact={onOpenArtifact}
      />

      {compact && totalActions > displayItems.length && onViewAll && (
        <div className="row-between">
          <span className="text-xs muted">
            Showing latest {displayItems.length} of {totalActions} actions
          </span>
          <button type="button" className="btn btn-sm" onClick={onViewAll}>
            Browse all {totalActions} actions →
          </button>
        </div>
      )}

      {!compact && showActionControls && totalActions > pageSize && (
        <div className="row-between">
          <span className="text-xs mono muted">
            Showing {resolvedOffset + 1}–{Math.min(resolvedOffset + pageSize, totalActions)} of{' '}
            {totalActions} actions
          </span>
          <div className="row gap-xs">
            <button
              type="button"
              className="btn btn-sm"
              disabled={resolvedOffset === 0}
              onClick={() => {
                setFollowLatest(false);
                setOffset(Math.max(0, resolvedOffset - pageSize));
              }}
            >
              <ChevronLeft size={13} /> Prev
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={resolvedOffset + pageSize >= totalActions}
              onClick={() => {
                setFollowLatest(false);
                setOffset(resolvedOffset + pageSize);
              }}
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Factory returning the Discovery `actions` section slot (M3.2f) for `DiscoveryPanel`. */
export function createActionsSectionSlot(): DiscoverySectionSlot {
  return {
    focusLabel: 'Browse all →',
    render: (ctx) => (
      <ActivitySection
        jobId={ctx.jobId}
        iteration={ctx.selectedIteration}
        events={ctx.events}
        actionCounts={ctx.knowledge?.action_counts ?? {}}
        actionsSignal={ctx.actionsSignal}
        isLive={ctx.isJobActive}
        compact={ctx.compact}
        onViewAll={() => ctx.onFocusSection('actions')}
        onOpenArtifact={ctx.onOpenArtifact}
      />
    ),
  };
}
