/**
 * Pipeline execution, stages, co-investigation feedback, and SSE event contracts (F0.2).
 */
import type { JobStatus } from './common';

/**
 * Named backend pipeline preset controlling review/feedback hooks.
 * Open-ended string because built-in profiles are discovered dynamically via
 * `GET /api/v1/pipeline/profiles`.
 */
export type PipelineProfile = string;

export type FeedbackAction = 'continue' | 'finish';
export type FeedbackTimeoutAction = 'continue' | 'finish' | 'cancel';
export type SummaryMode = 'llm' | 'deterministic';
export type ReasoningEffort = 'low' | 'medium' | 'high' | 'max';
export type CompletionConfidence = 'low' | 'medium' | 'high';

/** Lifecycle hook point at which a pipeline plugin executes. */
export type StageHook =
  | 'on_job_start'
  | 'after_iteration'
  | 'before_report'
  | 'after_report'
  | 'on_job_complete';

export type StageVerdict =
  | 'pass'
  | 'revise'
  | 'warn'
  | 'error'
  | 'timed_out'
  | 'skipped';

export type ArtifactKind =
  | 'markdown_review'
  | 'iteration_summary'
  | 'report_version'
  | 'structured_json'
  | 'plot'
  | 'approval_gate';

/** Optional per-job overrides for pipeline settings and plugin configurations. */
export interface PipelineConfigOverride {
  pipeline?: {
    max_revision_rounds?: number;
    max_revision_iterations?: number;
    default_timeout_seconds?: number;
    feedback_timeout_seconds?: number;
    on_feedback_timeout?: FeedbackTimeoutAction;
    [key: string]: unknown;
  };
  plugins?: Array<{
    name: string;
    enabled?: boolean;
    hook?: StageHook;
    hooks?: StageHook[];
    on_error?: string;
    timeout_seconds?: number;
    config?: Record<string, unknown>;
  }>;
  [key: string]: unknown;
}

export interface ArtifactRef {
  path: string;
  kind: ArtifactKind;
  label: string;
  mime_type: string | null;
  metadata: Record<string, unknown>;
}

export interface ReportVersionInfo {
  version: number;
  path: string;
  artifact: ArtifactRef;
}

export interface StageResult {
  plugin_name: string;
  hook: StageHook | null;
  revision_round: number;
  iteration?: number | null;
  status: StageVerdict;
  summary: string;
  target_hypotheses: string[];
  artifacts: ArtifactRef[];
  duration_ms: number | null;
  error: string | null;
  metadata: Record<string, unknown>;
}

/** Body for `POST /api/v1/jobs/{job_id}/feedback` during an `awaiting_feedback` pause. */
export interface JobFeedbackRequest {
  action?: FeedbackAction;
  feedback?: string;
  extra_iterations?: number | null;
}

export interface JobFeedbackResponse {
  job_id: string;
  status: JobStatus;
  iteration: number;
  action: FeedbackAction;
  max_iterations: number;
  feedback_recorded: boolean;
}

/** Structured metadata persisted in `StageResult.metadata` and `summary.json` by `iteration_summary`. */
export interface IterationSummaryMetadata {
  iteration: number;
  headline: string;
  body_markdown: string;
  mode_used?: SummaryMode | string;
  fallback_used?: boolean;
  ready_to_conclude?: boolean;
  completion_confidence?: CompletionConfidence | string;
  completion_reason?: string;
  suggested_next_steps?: string[];
  visualizations?: Array<{
    filename?: string;
    path: string;
    title?: string;
    description?: string;
  }>;
  counts?: Record<string, number>;
  model?: string;
}

/** Structured payload inside an `awaiting_feedback` SSE event. */
export interface AwaitingFeedbackEventData {
  iteration: number;
  max_iterations: number;
  headline: string;
  body_markdown: string;
  summary: string;
  summary_artifact: string | null;
  summary_json_artifact: string | null;
  visualizations: string[];
  ready_to_conclude: boolean;
  completion_confidence: CompletionConfidence | string;
  completion_reason: string;
  suggested_next_steps: string[];
  timeout_seconds: number | null;
  on_feedback_timeout: FeedbackTimeoutAction | string | null;
}

/** Structured payload inside a `feedback_received` SSE event. */
export interface FeedbackReceivedEventData {
  iteration: number;
  outcome: string;
  raw_outcome: string;
  has_feedback: boolean;
}

export interface StageRoundSummary {
  revision_round: number;
  stages: StageResult[];
}

export interface JobStagesResponse {
  job_id: string;
  status: JobStatus;
  live_report_path: string | null;
  report_versions: ReportVersionInfo[];
  rounds: StageRoundSummary[];
  stages: StageResult[];
}

/** Subset of JSON Schema (Pydantic v2) returned by `/pipeline/plugins` and `/pipeline/schema`. */
export interface JsonSchemaProperty {
  type?: 'string' | 'integer' | 'number' | 'boolean' | 'array' | 'object' | 'null' | string;
  title?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  items?: JsonSchemaProperty;
  anyOf?: JsonSchemaProperty[];
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean | JsonSchemaProperty;
}

/** Root JSON Schema object describing a settings block or plugin config dictionary. */
export interface JsonSchemaObject extends JsonSchemaProperty {
  type?: 'object' | string;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
}

/** Built-in lifecycle pipeline preset returned by `GET /api/v1/pipeline/profiles`. */
export interface PipelineProfileInfo {
  name: string;
  label: string;
  description: string;
  config: PipelineConfigOverride;
}

export interface PipelineProfileListResponse {
  profiles: PipelineProfileInfo[];
  total: number;
}

/** Built-in lifecycle plugin descriptor returned by `GET /api/v1/pipeline/plugins`. */
export interface PipelinePluginDescriptor {
  name: string;
  display_name: string;
  description: string;
  hooks: StageHook[];
  config_schema: JsonSchemaObject;
}

export interface PipelinePluginListResponse {
  plugins: PipelinePluginDescriptor[];
  total: number;
}

/** Response from `GET /api/v1/pipeline/schema` describing API-enforced config schemas. */
export interface PipelineSchemaResponse {
  pipeline_settings_schema: JsonSchemaObject;
  plugin_entry_schema: JsonSchemaObject;
}

/** Normalized SSE event frame emitted by `GET /api/v1/jobs/{job_id}/events`. */
export interface JobEvent {
  seq: number;
  ts: string;
  job_id: string;
  event: string;
  hook: StageHook | null;
  plugin: string | null;
  revision_round: number | null;
  data: Record<string, unknown>;
  /** True for non-persisted live notifications (e.g. `knowledge_updated`) with no replay sequence ID. */
  ephemeral?: boolean;
}
