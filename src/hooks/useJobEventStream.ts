/**
 * Shared real-time SSE lifecycle hook for OpenScientist jobs (M1.5).
 *
 * Wraps `streamJobEvents()` (F0.2) to manage connection state, `Last-Event-ID`
 * resumption, `follow` mode toggling, persisted event deduplication, and live
 * `knowledge_updated` / milestone callbacks for `JobDetailView` (M2.3) and its
 * child panels (M3/M4).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { streamJobEvents } from '../api/sse';
import type { JobStatus } from '../api/types/common';
import type { KnowledgeUpdatedEvent } from '../api/types/knowledge';
import type { JobEvent } from '../api/types/pipeline';
import { useApp } from '../context/AppContext';
import { formatTimeOnly } from '../utils/format';
import { isTerminalStatus } from '../utils/status';

/** Connection lifecycle state of the job SSE stream. */
export type EventStreamStatus =
  | 'idle'
  | 'connecting'
  | 'streaming'
  | 'closed'
  | 'paused'
  | 'error';

/** Persisted lifecycle events that warrant refreshing job detail/stages state. */
const MILESTONE_EVENTS = new Set([
  'iteration_started',
  'iteration_completed',
  'awaiting_feedback',
  'feedback_received',
  'report_archived',
  'stage_completed',
  'job_completed',
  'job_failed',
  'job_cancelled',
]);

/** Options for `useJobEventStream()`. */
export interface UseJobEventStreamOptions {
  jobId: string;
  /** Initial/current status used to choose `follow` mode once the job metadata loads. */
  jobStatus: JobStatus | null;
  /** Invoked when a persisted milestone event arrives (stored in a ref to avoid reconnects). */
  onMilestone?: (evt: JobEvent) => void;
  /** Invoked on each ephemeral `knowledge_updated` delta frame. */
  onKnowledgeUpdated?: (update: KnowledgeUpdatedEvent) => void;
}

/** Reactive SSE stream state and controls returned by `useJobEventStream()`. */
export interface JobEventStream {
  events: JobEvent[];
  follow: boolean;
  setFollow: (next: boolean) => void;
  streamState: EventStreamStatus;
  error: string | null;
  clearError: () => void;
  lastSeq: number;
  lastKeepalive: string | null;
  lastKnowledgeUpdate: KnowledgeUpdatedEvent | null;
  pause: () => void;
  resume: () => void;
  reload: () => void;
}

/**
 * Manages the `GET /api/v1/jobs/{jobId}/events` SSE stream for a single job.
 *
 * Automatically connects once `jobStatus` resolves (following live events for
 * active jobs and replaying history once for terminal jobs), and cleanly aborts
 * whenever `jobId` changes or the caller unmounts.
 */
export function useJobEventStream({
  jobId,
  jobStatus,
  onMilestone,
  onKnowledgeUpdated,
}: UseJobEventStreamOptions): JobEventStream {
  const { baseUrl, apiKey } = useApp();
  const [events, setEvents] = useState<JobEvent[]>([]);
  const [follow, setFollowState] = useState<boolean>(false);
  const [streamState, setStreamState] = useState<EventStreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lastSeq, setLastSeq] = useState<number>(0);
  const [lastKeepalive, setLastKeepalive] = useState<string | null>(null);
  const [lastKnowledgeUpdate, setLastKnowledgeUpdate] = useState<KnowledgeUpdatedEvent | null>(null);

  const lastSeqRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const initializedJobRef = useRef<string | null>(null);
  const followRef = useRef<boolean>(false);

  // Keep latest callbacks in refs so re-renders never tear down and reconnect the SSE stream.
  const onMilestoneRef = useRef(onMilestone);
  onMilestoneRef.current = onMilestone;
  const onKnowledgeUpdatedRef = useRef(onKnowledgeUpdated);
  onKnowledgeUpdatedRef.current = onKnowledgeUpdated;

  const startStream = useCallback(
    (opts: { reset: boolean; followMode: boolean }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (opts.reset) {
        setEvents([]);
        lastSeqRef.current = 0;
        setLastSeq(0);
      }

      setError(null);
      setStreamState('connecting');

      // On resume (`reset: false`), pass the last seen persisted sequence via Last-Event-ID.
      const resumeFrom =
        !opts.reset && lastSeqRef.current > 0 ? lastSeqRef.current : undefined;

      void streamJobEvents({
        baseUrl,
        apiKey,
        jobId,
        follow: opts.followMode,
        lastEventId: resumeFrom,
        signal: controller.signal,
        onOpen: () => {
          if (!controller.signal.aborted) {
            setStreamState('streaming');
          }
        },
        onKeepalive: () => {
          if (!controller.signal.aborted) {
            setLastKeepalive(formatTimeOnly(new Date().toISOString()));
          }
        },
        onKnowledgeUpdated: (update) => {
          if (controller.signal.aborted) return;
          setLastKnowledgeUpdate(update);
          onKnowledgeUpdatedRef.current?.(update);
        },
        onEvent: (evt) => {
          if (controller.signal.aborted) return;
          if (!evt.ephemeral && evt.seq > lastSeqRef.current) {
            lastSeqRef.current = evt.seq;
            setLastSeq(evt.seq);
          }
          setEvents((prev) => {
            // Deduplicate persisted events by `seq` across pause/resume boundaries.
            if (!evt.ephemeral && evt.seq > 0 && prev.some((p) => !p.ephemeral && p.seq === evt.seq)) {
              return prev;
            }
            return [...prev, evt];
          });
          if (MILESTONE_EVENTS.has(evt.event)) {
            onMilestoneRef.current?.(evt);
          }
        },
      })
        .then(() => {
          if (!controller.signal.aborted) {
            setStreamState('closed');
          }
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : 'Event stream disconnected');
          setStreamState('error');
        });
    },
    [baseUrl, apiKey, jobId],
  );

  // Reset all stream state whenever switching to a different job or unmounting.
  useEffect(() => {
    abortRef.current?.abort();
    initializedJobRef.current = null;
    setEvents([]);
    lastSeqRef.current = 0;
    setLastSeq(0);
    setLastKeepalive(null);
    setLastKnowledgeUpdate(null);
    setError(null);
    setStreamState('idle');

    return () => {
      abortRef.current?.abort();
    };
  }, [jobId]);

  // Auto-connect once initial `jobStatus` is known for the current job.
  useEffect(() => {
    if (!jobStatus) return;
    if (initializedJobRef.current === jobId) return;
    initializedJobRef.current = jobId;
    const initialFollow = !isTerminalStatus(jobStatus);
    followRef.current = initialFollow;
    setFollowState(initialFollow);
    startStream({ reset: true, followMode: initialFollow });
  }, [jobId, jobStatus, startStream]);

  const setFollow = useCallback(
    (next: boolean) => {
      followRef.current = next;
      setFollowState(next);
      startStream({ reset: true, followMode: next });
    },
    [startStream],
  );

  const pause = useCallback(() => {
    abortRef.current?.abort();
    setStreamState('paused');
  }, []);

  const resume = useCallback(() => {
    startStream({ reset: false, followMode: followRef.current });
  }, [startStream]);

  const reload = useCallback(() => {
    startStream({ reset: true, followMode: followRef.current });
  }, [startStream]);

  const clearError = useCallback(() => setError(null), []);

  return {
    events,
    follow,
    setFollow,
    streamState,
    error,
    clearError,
    lastSeq,
    lastKeepalive,
    lastKnowledgeUpdate,
    pause,
    resume,
    reload,
  };
}
