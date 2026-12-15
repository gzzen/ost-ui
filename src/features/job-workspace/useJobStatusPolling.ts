/**
 * Fallback 4-second status polling hook for active jobs when SSE is not streaming (M2.3).
 *
 * Polls lightweight `GET /jobs/{id}/status` only while a job is active and the
 * SSE stream is connecting, paused, closed, or errored; triggers a full snapshot
 * refresh whenever status or iteration advances.
 */
import { useEffect, type RefObject } from 'react';
import type { JobStatus } from '@/api/types/common';
import type { JobDetailResponse, JobStatusResponse } from '@/api/types/jobs';
import { useApp } from '@/context/AppContext';
import type { EventStreamStatus } from '@/hooks/useJobEventStream';
import { isActiveStatus } from '@/utils/status';

export interface UseJobStatusPollingOptions {
  jobId: string;
  jobStatus: JobStatus | null;
  streamState: EventStreamStatus;
  activeJobIdRef: RefObject<string | null>;
  jobRef: RefObject<JobDetailResponse | null>;
  onStatusPatch: (status: JobStatusResponse) => void;
  onTransition: () => void;
  /** Optional callback fired on non-transition polls so active views stay fresh when SSE is offline. */
  onPollTick?: () => void;
}

const POLL_INTERVAL_MS = 4000;

/** Polls `/jobs/{id}/status` as a safety net whenever SSE streaming is unavailable. */
export function useJobStatusPolling({
  jobId,
  jobStatus,
  streamState,
  activeJobIdRef,
  jobRef,
  onStatusPatch,
  onTransition,
  onPollTick,
}: UseJobStatusPollingOptions): void {
  const { client } = useApp();

  useEffect(() => {
    if (!jobStatus || !isActiveStatus(jobStatus) || streamState === 'streaming') return;
    const targetId = jobId;

    const timer = window.setInterval(async () => {
      try {
        const s = await client.getJobStatus(targetId);
        if (activeJobIdRef.current !== targetId) return;

        const prev = jobRef.current;
        const transitioned = Boolean(
          prev && (prev.status !== s.status || prev.current_iteration !== s.current_iteration),
        );

        onStatusPatch(s);
        if (transitioned) {
          onTransition();
        } else {
          onPollTick?.();
        }
      } catch {
        // Ignore transient polling failures; next tick or SSE reconnect will recover.
      }
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [
    client,
    jobId,
    jobStatus,
    streamState,
    activeJobIdRef,
    jobRef,
    onStatusPatch,
    onTransition,
    onPollTick,
  ]);
}
