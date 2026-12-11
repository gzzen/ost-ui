/**
 * Job CRUD, lifecycle control, visibility, and artifact download endpoints (`/jobs`) (F0.2).
 */
import type { ArtifactFileResult, HttpTransport } from '../http';
import type {
  CreateJobInput,
  JobDetailResponse,
  JobListResponse,
  JobResponse,
  JobStatusResponse,
} from '../types/jobs';

/** Creates core job management and artifact download methods bound to `http`. */
export function createJobsEndpoints(http: HttpTransport) {
  return {
    listJobs(params?: { status?: string; limit?: number; offset?: number }): Promise<JobListResponse> {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      if (params?.limit != null) qs.set('limit', String(params.limit));
      if (params?.offset != null) qs.set('offset', String(params.offset));
      const query = qs.toString();
      return http.requestJson<JobListResponse>(`/jobs${query ? `?${query}` : ''}`);
    },

    /**
     * Submits a new investigation job. Automatically switches to `multipart/form-data`
     * when `data_files` are attached, otherwise sends `application/json`.
     */
    createJob(input: CreateJobInput): Promise<JobResponse> {
      const files = input.data_files ?? [];
      if (files.length > 0) {
        const fd = new FormData();
        fd.append('research_question', input.research_question);
        if (input.short_title) fd.append('short_title', input.short_title);
        if (input.description) fd.append('description', input.description);
        if (input.max_iterations != null) fd.append('max_iterations', String(input.max_iterations));
        if (input.use_hypotheses != null) fd.append('use_hypotheses', String(input.use_hypotheses));
        if (input.investigation_mode) fd.append('investigation_mode', input.investigation_mode);
        if (input.pdb_code) fd.append('pdb_code', input.pdb_code);
        if (input.space_group) fd.append('space_group', input.space_group);
        if (input.pipeline_profile) fd.append('pipeline_profile', input.pipeline_profile);
        if (input.pipeline_config) {
          fd.append('pipeline_config', JSON.stringify(input.pipeline_config));
        }
        for (const file of files) {
          fd.append('data_files', file);
        }
        return http.requestJson<JobResponse>('/jobs', {
          method: 'POST',
          body: fd,
        });
      }

      const payload: Record<string, unknown> = {
        research_question: input.research_question,
      };
      if (input.short_title) payload.short_title = input.short_title;
      if (input.description) payload.description = input.description;
      if (input.max_iterations != null) payload.max_iterations = input.max_iterations;
      if (input.use_hypotheses != null) payload.use_hypotheses = input.use_hypotheses;
      if (input.investigation_mode) payload.investigation_mode = input.investigation_mode;
      if (input.pdb_code) payload.pdb_code = input.pdb_code;
      if (input.space_group) payload.space_group = input.space_group;
      if (input.pipeline_profile) payload.pipeline_profile = input.pipeline_profile;
      if (input.pipeline_config) payload.pipeline_config = input.pipeline_config;

      return http.requestJson<JobResponse>('/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    getJob(jobId: string): Promise<JobDetailResponse> {
      return http.requestJson<JobDetailResponse>(`/jobs/${encodeURIComponent(jobId)}`);
    },

    getJobStatus(jobId: string): Promise<JobStatusResponse> {
      return http.requestJson<JobStatusResponse>(`/jobs/${encodeURIComponent(jobId)}/status`);
    },

    cancelJob(jobId: string): Promise<void> {
      return http.requestJson<void>(`/jobs/${encodeURIComponent(jobId)}/cancel`, {
        method: 'POST',
      });
    },

    updateJobVisibility(jobId: string, isPublic: boolean): Promise<JobResponse> {
      return http.requestJson<JobResponse>(`/jobs/${encodeURIComponent(jobId)}/visibility`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_public: isPublic }),
      });
    },

    downloadReport(jobId: string): Promise<ArtifactFileResult> {
      return http.requestBlob(`/jobs/${encodeURIComponent(jobId)}/report`);
    },

    downloadArtifactsZip(jobId: string): Promise<ArtifactFileResult> {
      return http.requestBlob(`/jobs/${encodeURIComponent(jobId)}/artifacts`);
    },

    /** Downloads a single job artifact by workspace-relative path (encoding each segment). */
    getArtifact(jobId: string, relPath: string, signal?: AbortSignal): Promise<ArtifactFileResult> {
      const encodedPath = relPath
        .replace(/^\/+/, '')
        .split('/')
        .map(encodeURIComponent)
        .join('/');
      return http.requestBlob(`/jobs/${encodeURIComponent(jobId)}/artifacts/${encodedPath}`, signal);
    },
  };
}
