/**
 * Job lifecycle, listing, status, and creation contracts (`/api/v1/jobs`) (F0.2).
 */
import type { JobStatus } from './common';
import type { PipelineConfigOverride, PipelineProfile } from './pipeline';

/** Top-level execution mode: fully autonomous or human-in-the-loop co-investigation. */
export type InvestigationMode = 'autonomous' | 'coinvestigate';

/** Summary representation of a job returned by list/create/visibility endpoints. */
export interface JobResponse {
  id: string;
  research_question: string;
  short_title: string | null;
  description: string | null;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  max_iterations: number;
  current_iteration: number;
  pdb_code: string | null;
  space_group: string | null;
  queue_reason: string | null;
  stop_note: string | null;
  is_public: boolean;
}

/** Extended job payload returned by `GET /api/v1/jobs/{job_id}`. */
export interface JobDetailResponse extends JobResponse {
  investigation_mode: string | null;
  result_summary: string | null;
  error_message: string | null;
  version_info: Record<string, unknown> | null;
}

export interface JobListResponse {
  jobs: JobResponse[];
  total: number;
}

/** Lightweight status snapshot returned by `GET /api/v1/jobs/{job_id}/status`. */
export interface JobStatusResponse {
  id: string;
  status: JobStatus;
  current_iteration: number;
  max_iterations: number;
  error_message: string | null;
  queue_reason: string | null;
  stop_note: string | null;
}

/** Input payload for `POST /api/v1/jobs` (multipart when `data_files` is non-empty, else JSON). */
export interface CreateJobInput {
  research_question: string;
  short_title?: string | null;
  description?: string | null;
  max_iterations?: number | null;
  use_hypotheses?: boolean;
  investigation_mode?: InvestigationMode;
  pdb_code?: string | null;
  space_group?: string | null;
  pipeline_profile?: PipelineProfile | null;
  pipeline_config?: PipelineConfigOverride | null;
  data_files?: File[];
}
