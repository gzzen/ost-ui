/**
 * Shared state and real-time orchestration hook for a single job workspace (M2.3).
 *
 * Composes `useJobSnapshots` (REST loading), `useJobEventStream` (live SSE),
 * `useJobStatusPolling` (4s fallback when SSE is inactive), and `useJobActions`
 * (cancel, visibility, report/ZIP downloads) into a single workspace contract.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { JobDetailResponse, JobStatusResponse } from '@/api/types/jobs';
import type { JobKnowledgeResponse, KnowledgeUpdatedEvent } from '@/api/types/knowledge';
import type {
  JobFeedbackResponse,
  JobStagesResponse,
  StageResult,
} from '@/api/types/pipeline';
import { useJobEventStream, type JobEventStream } from '@/hooks/useJobEventStream';
import {
  parseAwaitingFeedbackEvent,
  type ParsedAwaitingFeedback,
} from './jobEvents';
import { useJobActions, type JobActionKind } from './useJobActions';
import { useJobSnapshots } from './useJobSnapshots';
import { useJobStatusPolling } from './useJobStatusPolling';

export type { JobActionKind };

/** `knowledge_updated.changed` keys that require refetching `GET /jobs/{id}/knowledge`. */
const KNOWLEDGE_REFETCH_KEYS = new Set([
  'iteration',
  'hypotheses',
  'findings',
  'literature',
  'iteration_summaries',
  'visualizations',
  'actions',
]);

/** Full workspace state and action handlers exposed to `JobDetailView` and Level 3–4 panels. */
export interface JobWorkspaceState {
  job: JobDetailResponse | null;
  stages: JobStagesResponse | null;
  knowledge: JobKnowledgeResponse | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  stagesError: string | null;
  knowledgeLoading: boolean;
  knowledgeError: string | null;
  actionBusy: JobActionKind | null;
  /** Increments whenever action trace data should be refetched by an Actions panel. */
  actionsSignal: number;
  eventStream: JobEventStream;
  /** Derived `after_iteration` / `iteration_summary` stage entries. */
  iterSummaryStages: StageResult[];
  /** Count of non-iteration-summary stages (e.g. `review_agent` critique stages). */
  reviewStagesCount: number;
  /** Most recent `awaiting_feedback` SSE frame observed for this job. */
  latestAwaitingEvent: ParsedAwaitingFeedback | null;
  /** Real-time `agent_status` string (preferring SSE delta over last knowledge snapshot). */
  liveAgentStatus: string | null;
  refreshAll: () => Promise<void>;
  refreshKnowledge: () => void;
  handleCancel: () => Promise<void>;
  handleToggleVisibility: () => Promise<void>;
  handleDownloadReport: () => Promise<void>;
  handleDownloadZip: () => Promise<void>;
  handleFeedbackSubmitted: (res: JobFeedbackResponse) => void;
}

/** Loads, streams, and manages mutations for a single OpenScientist job workspace. */
export function useJobWorkspace(jobId: string): JobWorkspaceState {
  const snapshots = useJobSnapshots(jobId);
  const {
    job,
    setJob,
    stages,
    knowledge,
    setKnowledge,
    activeJobIdRef,
    jobRef,
    loadJob,
    loadStages,
    loadKnowledge,
    refreshAll,
    bumpActionsSignal,
    setError,
  } = snapshots;

  const lastActionCountRef = useRef<number>(-1);
  useEffect(() => {
    lastActionCountRef.current = -1;
  }, [jobId]);

  const handleKnowledgeUpdated = useCallback(
    (update: KnowledgeUpdatedEvent) => {
      const prevStatus = jobRef.current?.status;

      setJob((prev) =>
        prev
          ? {
              ...prev,
              status: update.status,
              current_iteration: update.current_iteration,
            }
          : prev,
      );

      if (prevStatus && prevStatus !== update.status) {
        void loadJob();
        void loadStages();
      }

      // Patch `agent_status` with zero latency so the header badge updates live.
      setKnowledge((prev) =>
        prev
          ? {
              ...prev,
              status: update.status,
              current_iteration: update.current_iteration,
              agent_status: update.agent_status,
              agent_status_updated_at: update.ts,
            }
          : prev,
      );

      const hasKnowledgeDelta = update.changed.some((key) => KNOWLEDGE_REFETCH_KEYS.has(key));
      const actionCountChanged = update.counts.actions !== lastActionCountRef.current;
      lastActionCountRef.current = update.counts.actions;

      if (hasKnowledgeDelta) {
        void loadKnowledge();
      }
      // Refetch actions whenever actions count changes, `actions` is flagged, or any knowledge
      // artifact changes (hypotheses/findings/plots/literature are produced by actions).
      if (hasKnowledgeDelta || actionCountChanged || update.changed.includes('actions')) {
        bumpActionsSignal();
      }
    },
    [jobRef, setJob, setKnowledge, loadJob, loadStages, loadKnowledge, bumpActionsSignal],
  );

  const handleMilestone = useCallback(() => {
    void refreshAll();
  }, [refreshAll]);

  const eventStream = useJobEventStream({
    jobId,
    jobStatus: job?.status ?? null,
    onMilestone: handleMilestone,
    onKnowledgeUpdated: handleKnowledgeUpdated,
  });

  const handleStatusPatch = useCallback(
    (s: JobStatusResponse) => {
      setJob((cur) =>
        cur
          ? {
              ...cur,
              status: s.status,
              current_iteration: s.current_iteration,
              max_iterations: s.max_iterations,
              error_message: s.error_message,
              queue_reason: s.queue_reason,
              stop_note: s.stop_note,
            }
          : cur,
      );
    },
    [setJob],
  );

  const handlePollTransition = useCallback(() => {
    void refreshAll();
  }, [refreshAll]);

  const handlePollTick = useCallback(() => {
    void loadKnowledge();
    bumpActionsSignal();
  }, [loadKnowledge, bumpActionsSignal]);

  useJobStatusPolling({
    jobId,
    jobStatus: job?.status ?? null,
    streamState: eventStream.streamState,
    activeJobIdRef,
    jobRef,
    onStatusPatch: handleStatusPatch,
    onTransition: handlePollTransition,
    onPollTick: handlePollTick,
  });

  const handleVisibilityUpdated = useCallback(
    (isPublic: boolean) => {
      setJob((prev) => (prev ? { ...prev, is_public: isPublic } : prev));
    },
    [setJob],
  );

  const actions = useJobActions({
    jobId,
    job,
    onError: setError,
    onReloadJob: loadJob,
    onVisibilityUpdated: handleVisibilityUpdated,
  });

  const handleFeedbackSubmitted = useCallback(
    (res: JobFeedbackResponse) => {
      setJob((prev) =>
        prev
          ? {
              ...prev,
              status: res.status,
              max_iterations: res.max_iterations,
            }
          : prev,
      );
      void refreshAll();
    },
    [setJob, refreshAll],
  );

  const iterSummaryStages = useMemo(
    () =>
      (stages?.stages ?? []).filter(
        (s) => s.plugin_name === 'iteration_summary' || s.hook === 'after_iteration',
      ),
    [stages],
  );

  const reviewStagesCount = useMemo(
    () =>
      (stages?.stages ?? []).filter(
        (s) => s.plugin_name !== 'iteration_summary' && s.hook !== 'after_iteration',
      ).length,
    [stages],
  );

  const latestAwaitingEvent = useMemo(() => {
    let latest: ParsedAwaitingFeedback | null = null;
    for (const evt of eventStream.events) {
      const parsed = parseAwaitingFeedbackEvent(evt);
      if (parsed) latest = parsed;
    }
    return latest;
  }, [eventStream.events]);

  const liveAgentStatus =
    eventStream.lastKnowledgeUpdate?.agent_status ?? knowledge?.agent_status ?? null;

  return {
    job,
    stages,
    knowledge,
    loading: snapshots.loading,
    error: snapshots.error,
    clearError: snapshots.clearError,
    stagesError: snapshots.stagesError,
    knowledgeLoading: snapshots.knowledgeLoading,
    knowledgeError: snapshots.knowledgeError,
    actionBusy: actions.actionBusy,
    actionsSignal: snapshots.actionsSignal,
    eventStream,
    iterSummaryStages,
    reviewStagesCount,
    latestAwaitingEvent,
    liveAgentStatus,
    refreshAll,
    refreshKnowledge: snapshots.refreshKnowledge,
    handleCancel: actions.handleCancel,
    handleToggleVisibility: actions.handleToggleVisibility,
    handleDownloadReport: actions.handleDownloadReport,
    handleDownloadZip: actions.handleDownloadZip,
    handleFeedbackSubmitted,
  };
}
