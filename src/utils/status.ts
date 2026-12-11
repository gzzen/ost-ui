/**
 * Pure status and stage-verdict semantic helpers (M1.1 / M1.2).
 *
 * Maps raw backend enum values (`JobStatus`, `StageVerdict`) to CSS badge tones
 * and active/terminal predicates without altering raw API values.
 */
import type { JobStatus } from '../api/types/common';
import type { StageVerdict } from '../api/types/pipeline';

/** Semantic visual tone corresponding to `.badge-<tone>` classes in `controls.css`. */
export type BadgeTone = 'neutral' | 'info' | 'success' | 'warn' | 'danger';

/** Returns true when a job has reached a final state and will no longer produce live updates. */
export function isTerminalStatus(status: JobStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
}

/** Returns true when a job is still queued, running, waiting for feedback, or generating a report. */
export function isActiveStatus(status: JobStatus): boolean {
  return !isTerminalStatus(status);
}

/** Maps a backend `JobStatus` enum value to its semantic badge tone. */
export function statusTone(status: JobStatus): BadgeTone {
  switch (status) {
    case 'completed':
      return 'success';
    case 'running':
    case 'generating_report':
      return 'info';
    case 'awaiting_feedback':
    case 'queued':
    case 'pending':
      return 'warn';
    case 'failed':
      return 'danger';
    case 'cancelled':
    default:
      return 'neutral';
  }
}

/** Maps a pipeline `StageVerdict` enum value to its semantic badge tone. */
export function verdictTone(verdict: StageVerdict): BadgeTone {
  switch (verdict) {
    case 'pass':
      return 'success';
    case 'revise':
    case 'warn':
      return 'warn';
    case 'error':
    case 'timed_out':
      return 'danger';
    case 'skipped':
    default:
      return 'neutral';
  }
}
