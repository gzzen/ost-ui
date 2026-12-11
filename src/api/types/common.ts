/**
 * Shared foundational API types used across multiple OpenScientist domains (F0.2).
 */

/** Lifecycle state of an OpenScientist investigation job (open-ended for forward compatibility). */
export type JobStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'awaiting_feedback'
  | 'generating_report'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | (string & {});

/** Response from `GET /api/v1/health` (unauthenticated backend probe). */
export interface HealthResponse {
  status: string;
  version: string;
  api: string;
}
