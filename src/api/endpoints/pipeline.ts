/**
 * Investigation pipeline, co-investigation feedback, knowledge graph, and action log endpoints (F0.2).
 */
import type { HttpTransport } from '../http';
import type { JobActionsResponse, JobKnowledgeResponse } from '../types/knowledge';
import type {
  JobFeedbackRequest,
  JobFeedbackResponse,
  JobStagesResponse,
  PipelinePluginDescriptor,
  PipelinePluginListResponse,
  PipelineProfileInfo,
  PipelineProfileListResponse,
  PipelineSchemaResponse,
} from '../types/pipeline';

/** Creates pipeline stage, feedback, knowledge, and action-trace methods bound to `http`. */
export function createPipelineEndpoints(http: HttpTransport) {
  return {
    /** Lists built-in pipeline presets with labels, descriptions, and resolved API-safe configs. */
    listPipelineProfiles(): Promise<PipelineProfileListResponse> {
      return http.requestJson<PipelineProfileListResponse>('/pipeline/profiles');
    },

    /** Fetches a single built-in pipeline preset by name. */
    getPipelineProfile(profileName: string): Promise<PipelineProfileInfo> {
      return http.requestJson<PipelineProfileInfo>(
        `/pipeline/profiles/${encodeURIComponent(profileName)}`,
      );
    },

    /** Lists API-allowed built-in plugins along with their JSON Schemas (`config_schema`). */
    listPipelinePlugins(): Promise<PipelinePluginListResponse> {
      return http.requestJson<PipelinePluginListResponse>('/pipeline/plugins');
    },

    /** Fetches a single built-in plugin descriptor by name. */
    getPipelinePlugin(pluginName: string): Promise<PipelinePluginDescriptor> {
      return http.requestJson<PipelinePluginDescriptor>(
        `/pipeline/plugins/${encodeURIComponent(pluginName)}`,
      );
    },

    /** Returns API-enforced JSON Schemas for `pipeline_config.pipeline` and `plugins[]` entries. */
    getPipelineSchema(): Promise<PipelineSchemaResponse> {
      return http.requestJson<PipelineSchemaResponse>('/pipeline/schema');
    },

    /** Submits scientist feedback to resume or conclude a job paused in `awaiting_feedback`. */
    submitJobFeedback(
      jobId: string,
      input: JobFeedbackRequest,
    ): Promise<JobFeedbackResponse> {
      const payload: Record<string, unknown> = {
        action: input.action ?? 'continue',
        feedback: input.feedback ?? '',
      };
      if (input.extra_iterations != null) {
        payload.extra_iterations = input.extra_iterations;
      }
      return http.requestJson<JobFeedbackResponse>(`/jobs/${encodeURIComponent(jobId)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    getJobStages(jobId: string): Promise<JobStagesResponse> {
      return http.requestJson<JobStagesResponse>(`/jobs/${encodeURIComponent(jobId)}/stages`);
    },

    getJobKnowledge(
      jobId: string,
      params?: {
        iteration?: number;
        include_actions?: boolean;
        actions_limit?: number;
        output_chars?: number;
      },
      signal?: AbortSignal,
    ): Promise<JobKnowledgeResponse> {
      const qs = new URLSearchParams();
      if (params?.iteration != null) qs.set('iteration', String(params.iteration));
      if (params?.include_actions != null) qs.set('include_actions', String(params.include_actions));
      if (params?.actions_limit != null) qs.set('actions_limit', String(params.actions_limit));
      if (params?.output_chars != null) qs.set('output_chars', String(params.output_chars));
      const query = qs.toString();
      return http.requestJson<JobKnowledgeResponse>(
        `/jobs/${encodeURIComponent(jobId)}/knowledge${query ? `?${query}` : ''}`,
        { signal },
      );
    },

    getJobActions(
      jobId: string,
      params?: {
        iteration?: number;
        action_type?: string;
        offset?: number;
        limit?: number;
        output_chars?: number;
      },
      signal?: AbortSignal,
    ): Promise<JobActionsResponse> {
      const qs = new URLSearchParams();
      if (params?.iteration != null) qs.set('iteration', String(params.iteration));
      if (params?.action_type) qs.set('action_type', params.action_type);
      if (params?.offset != null) qs.set('offset', String(params.offset));
      if (params?.limit != null) qs.set('limit', String(params.limit));
      if (params?.output_chars != null) qs.set('output_chars', String(params.output_chars));
      const query = qs.toString();
      return http.requestJson<JobActionsResponse>(
        `/jobs/${encodeURIComponent(jobId)}/actions${query ? `?${query}` : ''}`,
        { signal },
      );
    },
  };
}
