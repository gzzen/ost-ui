/**
 * Shared state and real-time orchestration hook for a single job workspace (M2.3).
 *
 * Coordinates `GET /jobs/{id}`, `/stages`, `/knowledge`, the live SSE event
 * stream (`useJobEventStream`), fallback 4s status polling when SSE is not
 * streaming, and owner actions (cancel, visibility toggle, report/ZIP download).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JobDetailResponse } from '../api/types/jobs';
import type { JobKnowledgeResponse, KnowledgeUpdatedEvent } from '../api/types/knowledge';
import type {
  JobFeedbackResponse,
  JobStagesResponse,
  StageResult,
} from '../api/types/pipeline';
import { useApp } from '../context/AppContext';
import { useJobEventStream, type JobEventStream } from './useJobEventStream';
import { shortId, triggerBlobDownload } from '../utils/format';
import {
  parseAwaitingFeedbackEvent,
  type ParsedAwaitingFeedback,
} from '../utils/jobEvents';
import { isActiveStatus } from '../utils/status';

/** Identifies which header action button currently holds the mutation lock. */
export type JobActionKind = 'cancel' | 'visibility' | 'report' | 'zip';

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
  const { client } = useApp();
  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [stages, setStages] = useState<JobStagesResponse | null>(null);
  const [knowledge, setKnowledge] = useState<JobKnowledgeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stagesError, setStagesError] = useState<string | null>(null);
  const [knowledgeLoading, setKnowledgeLoading] = useState(true);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<JobActionKind | null>(null);
  const [actionsSignal, setActionsSignal] = useState(0);

  // Coalesce bursty SSE `knowledge_updated` deltas so at most one knowledge fetch is in flight.
  const knowledgeInFlightRef = useRef(false);
  const knowledgeQueuedRef = useRef(false);
  // Tracks the active jobId (null when unmounted) so stale responses never overwrite newer job state.
  const activeJobIdRef = useRef<string | null>(jobId);
  // Mirrors `job` so SSE/poll callbacks can detect transitions without running side effects inside setState.
  const jobRef = useRef<JobDetailResponse | null>(null);
  jobRef.current = job;

  const loadJob = useCallback(async () => {
    const targetId = jobId;
    setError(null);
    try {
      const detail = await client.getJob(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setJob(detail);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setError(err instanceof Error ? err.message : 'Failed to load job');
    } finally {
      if (activeJobIdRef.current === targetId) {
        setLoading(false);
      }
    }
  }, [client, jobId]);

  const loadStages = useCallback(async () => {
    const targetId = jobId;
    setStagesError(null);
    try {
      const res = await client.getJobStages(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setStages(res);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setStagesError(err instanceof Error ? err.message : 'Could not load stage metadata');
    }
  }, [client, jobId]);

  const loadKnowledge = useCallback(async () => {
    const targetId = jobId;
    if (knowledgeInFlightRef.current) {
      knowledgeQueuedRef.current = true;
      return;
    }
    knowledgeInFlightRef.current = true;
    setKnowledgeError(null);
    try {
      const res = await client.getJobKnowledge(targetId);
      if (activeJobIdRef.current !== targetId) return;
      setKnowledge(res);
    } catch (err) {
      if (activeJobIdRef.current !== targetId) return;
      setKnowledgeError(err instanceof Error ? err.message : 'Could not load knowledge state');
    } finally {
      if (activeJobIdRef.current === targetId) {
        setKnowledgeLoading(false);
        knowledgeInFlightRef.current = false;
        if (knowledgeQueuedRef.current) {
          knowledgeQueuedRef.current = false;
          void loadKnowledge();
        }
      }
    }
  }, [client, jobId]);

  const refreshAll = useCallback(async () => {
    setActionsSignal((n) => n + 1);
    await Promise.all([loadJob(), loadStages(), loadKnowledge()]);
  }, [loadJob, loadStages, loadKnowledge]);

  const refreshKnowledge = useCallback(() => {
    void loadKnowledge();
    setActionsSignal((n) => n + 1);
  }, [loadKnowledge]);

  // Reset workspace state and load initial snapshots whenever `jobId` (or client) changes.
  useEffect(() => {
    activeJobIdRef.current = jobId;
    setLoading(true);
    setKnowledgeLoading(true);
    setJob(null);
    setStages(null);
    setKnowledge(null);
    setError(null);
    setStagesError(null);
    setKnowledgeError(null);
    knowledgeInFlightRef.current = false;
    knowledgeQueuedRef.current = false;
    void refreshAll();
    return () => {
      activeJobIdRef.current = null;
    };
  }, [jobId, refreshAll]);

  const handleKnowledgeUpdated = useCallback(
    (update: KnowledgeUpdatedEvent) => {
      const prevStatus = jobRef.current?.status;

      // Patch live job status/iteration purely without firing side effects inside setState.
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

      if (update.changed.some((key) => KNOWLEDGE_REFETCH_KEYS.has(key))) {
        void loadKnowledge();
      }
      if (update.changed.includes('actions')) {
        setActionsSignal((n) => n + 1);
      }
    },
    [loadJob, loadStages, loadKnowledge],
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

  // Fallback lightweight status poll while job is active and SSE is paused, errored, or connecting.
  useEffect(() => {
    if (!job || !isActiveStatus(job.status) || eventStream.streamState === 'streaming') return;
    const targetId = jobId;
    const timer = window.setInterval(async () => {
      try {
        const s = await client.getJobStatus(targetId);
        if (activeJobIdRef.current !== targetId) return;

        const prev = jobRef.current;
        const transitioned = Boolean(
          prev && (prev.status !== s.status || prev.current_iteration !== s.current_iteration),
        );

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

        if (transitioned) {
          void loadJob();
          void loadStages();
          void loadKnowledge();
          setActionsSignal((n) => n + 1);
        }
      } catch {
        // Ignore transient polling failures; next tick or SSE reconnect will recover.
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [
    client,
    job?.status,
    jobId,
    eventStream.streamState,
    loadJob,
    loadStages,
    loadKnowledge,
  ]);

  const handleCancel = useCallback(async () => {
    if (!window.confirm('Stop this job at the next iteration checkpoint?')) return;
    setActionBusy('cancel');
    setError(null);
    try {
      await client.cancelJob(jobId);
      await loadJob();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel job');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId, loadJob]);

  const handleToggleVisibility = useCallback(async () => {
    if (!job) return;
    setActionBusy('visibility');
    setError(null);
    try {
      const updated = await client.updateJobVisibility(jobId, !job.is_public);
      setJob((prev) => (prev ? { ...prev, is_public: updated.is_public } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility');
    } finally {
      setActionBusy(null);
    }
  }, [client, job, jobId]);

  const handleDownloadReport = useCallback(async () => {
    setActionBusy('report');
    setError(null);
    try {
      const file = await client.downloadReport(jobId);
      const ext = file.contentType.includes('pdf') ? 'pdf' : 'md';
      triggerBlobDownload(file.blob, file.filename || `report_${shortId(jobId)}.${ext}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download report');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId]);

  const handleDownloadZip = useCallback(async () => {
    setActionBusy('zip');
    setError(null);
    try {
      const file = await client.downloadArtifactsZip(jobId);
      triggerBlobDownload(file.blob, file.filename || `artifacts_${shortId(jobId)}.zip`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download artifacts');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId]);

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
    [refreshAll],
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

  const clearError = useCallback(() => setError(null), []);

  return {
    job,
    stages,
    knowledge,
    loading,
    error,
    clearError,
    stagesError,
    knowledgeLoading,
    knowledgeError,
    actionBusy,
    actionsSignal,
    eventStream,
    iterSummaryStages,
    reviewStagesCount,
    latestAwaitingEvent,
    liveAgentStatus,
    refreshAll,
    refreshKnowledge,
    handleCancel,
    handleToggleVisibility,
    handleDownloadReport,
    handleDownloadZip,
    handleFeedbackSubmitted,
  };
}
