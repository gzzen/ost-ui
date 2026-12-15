/**
 * Shared activity data hook fetching `GET /api/v1/jobs/{id}/actions` and
 * merging live SSE `events` into one unified `ActivityItem[]` stream.
 *
 * Uses coalesced refetching (`inFlightRef` + `queuedRef`) so rapid SSE
 * `actionsSignal` ticks or live interval refreshes never abort an in-flight
 * `/actions` request — aborts happen only when query parameters change or on
 * unmount.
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

/** Safety-net refresh interval while actively streaming live actions. */
const LIVE_REFRESH_INTERVAL_MS = 2500;

export interface UseActivitySourceOptions {
  jobId: string;
  /** Filter actions & events to one 1-based iteration, or `null` for all iterations. */
  iteration: number | null;
  /** Live SSE event frames from `useJobWorkspace`. */
  events: readonly JobEvent[];
  /** Per-iteration action type counts from `knowledge.action_counts`. */
  actionCounts?: Record<string, Record<string, number>>;
  /** Monotonic counter bumped when SSE signals `changed: ['actions']` or knowledge deltas. */
  actionsSignal: number;
  /** True while the job is actively executing; enables a coalesced live refresh safety net. */
  isLive?: boolean;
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
  isLive = false,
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

  const totalRef = useRef<number>(0);
  const totalFromCountsRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const queuedRef = useRef<boolean>(false);
  const queryGenRef = useRef<number>(0);

  const aggregatedCounts = useMemo(
    () => aggregateActionCounts(actionCounts, iteration),
    [actionCounts, iteration],
  );

  const totalFromCounts = useMemo(() => {
    if (actionType) return aggregatedCounts[actionType] ?? 0;
    return Object.values(aggregatedCounts).reduce((sum, n) => sum + n, 0);
  }, [aggregatedCounts, actionType]);

  // Keep latest count hint in a ref so knowledge updates never abort an in-flight fetch.
  totalFromCountsRef.current = totalFromCounts;

  const runFetch = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }

    const gen = queryGenRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;
    setError(null);

    try {
      const estimatedTotal = Math.max(totalRef.current, totalFromCountsRef.current);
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
        controller.signal,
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
          controller.signal,
        );
      }

      if (controller.signal.aborted || queryGenRef.current !== gen) return;
      totalRef.current = res.total;
      setData(res);
      setResolvedOffset(res.offset);
    } catch (err) {
      if (controller.signal.aborted || queryGenRef.current !== gen) return;
      setError(err instanceof Error ? err.message : 'Failed to load actions');
    } finally {
      if (queryGenRef.current === gen) {
        inFlightRef.current = false;
        if (!controller.signal.aborted) {
          setLoading(false);
          if (queuedRef.current) {
            queuedRef.current = false;
            void runFetch();
          }
        }
      }
    }
  }, [client, enabled, jobId, iteration, actionType, offset, pageSize, outputChars, followLatest]);

  // Reset & abort only when query parameters change or on unmount (never on live signal ticks).
  useEffect(() => {
    queryGenRef.current += 1;
    abortRef.current?.abort();
    inFlightRef.current = false;
    queuedRef.current = false;
    totalRef.current = 0;

    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    void runFetch();

    return () => {
      queryGenRef.current += 1;
      abortRef.current?.abort();
      inFlightRef.current = false;
      queuedRef.current = false;
    };
  }, [runFetch, enabled]);

  // Coalesced refresh whenever SSE bumps `actionsSignal`.
  useEffect(() => {
    if (!enabled || actionsSignal === 0) return;
    void runFetch();
  }, [actionsSignal, enabled, runFetch]);

  // Safety-net live refresh while an iteration is running so new actions always stream smoothly
  // even when the backend writes tool steps without emitting an explicit `changed: ['actions']` frame.
  useEffect(() => {
    if (!enabled || !isLive || !followLatest) return;
    const id = window.setInterval(() => {
      void runFetch();
    }, LIVE_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [enabled, isLive, followLatest, runFetch]);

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
    void runFetch();
  }, [runFetch]);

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
