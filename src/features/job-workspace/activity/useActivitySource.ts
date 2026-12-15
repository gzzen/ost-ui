/**
 * Shared activity data hook fetching `GET /api/v1/jobs/{id}/actions` and
 * merging live SSE `events` into one unified `ActivityItem[]` stream.
 *
 * Used by both `CoInvestigationPanel` (workspace-wide once, sliced per
 * iteration into `ActivityCard`s) and `ActivitySection` (Discovery M3.2f,
 * scoped to Discovery's active iteration filter with pagination controls).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisActionItem, JobActionsResponse } from '@/api/types/knowledge';
import type { JobEvent } from '@/api/types/pipeline';
import { useApp } from '@/context/AppContext';
import {
  aggregateActionCounts,
  buildActivityItems,
  summarizeActivity,
  type ActivityItem,
  type ActivitySourceFilter,
  type ActivitySummary,
} from './activityModel';

export interface UseActivitySourceOptions {
  jobId: string;
  /** Filter actions & events to one 1-based iteration, or `null` for all iterations. */
  iteration: number | null;
  /** Live SSE event frames from `useJobWorkspace`. */
  events: readonly JobEvent[];
  /** Per-iteration action type counts from `knowledge.action_counts`. */
  actionCounts?: Record<string, Record<string, number>>;
  /** Monotonic counter bumped when SSE signals `changed: ['actions']`. */
  actionsSignal: number;
  /** Optional `action_type` query parameter (e.g. `'execute_code'`). */
  actionType?: string;
  /** Source filter (`'all' | 'actions' | 'events'`). */
  sourceFilter?: ActivitySourceFilter;
  /** Include repetitive `knowledge_updated` delta frames (defaults to `false`). */
  includeRawEvents?: boolean;
  /** Max output characters returned per action (defaults to `2000`). */
  outputChars?: number;
  /** Page size passed to `/actions` (defaults to `50`). */
  pageSize?: number;
  /** Page offset passed to `/actions` when `followLatest` is false (defaults to `0`). */
  offset?: number;
  /** When true, automatically fetches the tail page of actions as new ones arrive. */
  followLatest?: boolean;
  /** Set false to skip REST fetching (e.g. when viewing Events-only). */
  enabled?: boolean;
}

export interface ActivitySourceState {
  actions: AnalysisActionItem[];
  items: ActivityItem[];
  summary: ActivitySummary;
  aggregatedCounts: Record<string, number>;
  totalActions: number;
  resolvedOffset: number;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  refresh: () => void;
}

/** Fetches paginated analysis actions and merges them with live SSE events. */
export function useActivitySource({
  jobId,
  iteration,
  events,
  actionCounts,
  actionsSignal,
  actionType = '',
  sourceFilter = 'all',
  includeRawEvents = false,
  outputChars = 2000,
  pageSize = 50,
  offset = 0,
  followLatest = false,
  enabled = true,
}: UseActivitySourceOptions): ActivitySourceState {
  const { client } = useApp();

  const [data, setData] = useState<JobActionsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [resolvedOffset, setResolvedOffset] = useState<number>(offset);
  const [manualRefreshTick, setManualRefreshTick] = useState<number>(0);

  const totalRef = useRef<number>(0);

  const aggregatedCounts = useMemo(
    () => aggregateActionCounts(actionCounts, iteration),
    [actionCounts, iteration],
  );

  const totalFromCounts = useMemo(() => {
    if (actionType) return aggregatedCounts[actionType] ?? 0;
    return Object.values(aggregatedCounts).reduce((sum, n) => sum + n, 0);
  }, [aggregatedCounts, actionType]);

  // Reset cached tail estimate whenever query identity changes.
  useEffect(() => {
    totalRef.current = 0;
  }, [jobId, iteration, actionType]);

  const fetchActions = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled) {
        setLoading(false);
        return;
      }

      setError(null);
      try {
        const estimatedTotal = Math.max(totalRef.current, totalFromCounts);
        let targetOffset = followLatest ? Math.max(0, estimatedTotal - pageSize) : offset;

        let res = await client.getJobActions(
          jobId,
          {
            iteration: iteration ?? undefined,
            action_type: actionType || undefined,
            offset: targetOffset,
            limit: pageSize,
            output_chars: outputChars,
          },
          signal,
        );

        // If the server has more actions than our local estimate while following latest, jump to true tail.
        if (followLatest && res.total > targetOffset + pageSize) {
          targetOffset = Math.max(0, res.total - pageSize);
          res = await client.getJobActions(
            jobId,
            {
              iteration: iteration ?? undefined,
              action_type: actionType || undefined,
              offset: targetOffset,
              limit: pageSize,
              output_chars: outputChars,
            },
            signal,
          );
        }

        totalRef.current = res.total;
        setData(res);
        setResolvedOffset(res.offset);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : 'Failed to load actions');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [
      client,
      enabled,
      jobId,
      iteration,
      actionType,
      offset,
      pageSize,
      outputChars,
      followLatest,
      totalFromCounts,
    ],
  );

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void fetchActions(controller.signal);
    return () => controller.abort();
  }, [fetchActions, actionsSignal, manualRefreshTick, enabled]);

  const actions = data?.actions ?? [];

  const items = useMemo(
    () =>
      buildActivityItems(actions, events, {
        iteration,
        sourceFilter,
        actionType,
        includeRawEvents,
      }),
    [actions, events, iteration, sourceFilter, actionType, includeRawEvents],
  );

  const summary = useMemo(
    () => summarizeActivity(items, actionCounts, iteration),
    [items, actionCounts, iteration],
  );

  const refresh = useCallback(() => {
    setManualRefreshTick((n) => n + 1);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    actions,
    items,
    summary,
    aggregatedCounts,
    totalActions: data?.total ?? totalFromCounts,
    resolvedOffset,
    loading,
    error,
    clearError,
    refresh,
  };
}
