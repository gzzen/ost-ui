/**
 * Discovery knowledge graph & execution trace contracts (`/knowledge`, `/actions`, SSE deltas) (F0.2).
 */
import type { JobStatus } from './common';

export type KnowledgeChangedKey =
  | 'iteration'
  | 'agent_status'
  | 'hypotheses'
  | 'findings'
  | 'literature'
  | 'iteration_summaries'
  | 'actions'
  | 'visualizations'
  | (string & {});

export interface KnowledgeUpdatedCounts {
  hypotheses: number;
  findings: number;
  literature: number;
  iteration_summaries: number;
  visualizations: number;
  actions: number;
}

/** High-frequency SSE delta signal indicating which knowledge collections changed. */
export interface KnowledgeUpdatedEvent {
  job_id: string;
  ts: string;
  status: JobStatus;
  current_iteration: number;
  agent_status: string | null;
  changed: KnowledgeChangedKey[];
  counts: KnowledgeUpdatedCounts;
}

export interface IterationSummaryItem {
  iteration: number;
  strapline: string;
  summary: string;
  created_at: string | null;
}

export interface HypothesisItem {
  id: string;
  iteration_proposed: number;
  statement: string;
  status: string;
  proposed_by: string;
  tested_at_iteration: number | null;
  test_code: string | null;
  result: unknown;
  spawned_hypotheses: string[];
}

export interface CitationItem {
  pmid: string;
  snippet: string;
  explanation?: string | null;
  validation_status?: string | null;
  [key: string]: unknown;
}

export interface FindingItem {
  id: string;
  iteration_discovered: number;
  title: string;
  evidence: string;
  supporting_hypotheses: string[];
  literature_support: string[];
  plots: string[];
  biological_interpretation: string;
  citations: CitationItem[];
}

export interface LiteratureItem {
  id: string;
  pmid: string;
  title: string;
  abstract: string | null;
  relevance_to: string[];
  retrieved_at_iteration: number | null;
  search_query: string | null;
}

export interface LiteratureSearchItem {
  iteration: number;
  timestamp: string;
  query: string;
  results_count: number;
  description: string;
}

export interface VisualizationItem {
  filename: string;
  path: string;
  title: string;
  iteration: number | null;
  description: string;
  code: string | null;
  artifact_url: string;
}

export interface FeedbackItem {
  after_iteration: number;
  text: string;
  submitted_at: string | null;
}

export interface AnalysisActionItem {
  iteration: number;
  action: string;
  timestamp: string;
  description: string;
  success: boolean;
  execution_time: number | null;
  code: string | null;
  query: string | null;
  results_count: number | null;
  plots: string[];
  output: string | null;
  output_truncated: boolean;
  extra: Record<string, unknown>;
}

/** Full structured discovery state returned by `GET /api/v1/jobs/{job_id}/knowledge`. */
export interface JobKnowledgeResponse {
  job_id: string;
  status: JobStatus;
  current_iteration: number;
  max_iterations: number;
  agent_status: string | null;
  agent_status_updated_at: string | null;
  consensus_answer: string | null;
  data_summary: Record<string, unknown>;
  iteration_summaries: IterationSummaryItem[];
  hypotheses: HypothesisItem[];
  findings: FindingItem[];
  literature: LiteratureItem[];
  literature_searches: LiteratureSearchItem[];
  visualizations: VisualizationItem[];
  feedback_history: FeedbackItem[];
  action_counts: Record<string, Record<string, number>>;
  actions: AnalysisActionItem[] | null;
}

/** Paginated execution log returned by `GET /api/v1/jobs/{job_id}/actions`. */
export interface JobActionsResponse {
  job_id: string;
  total: number;
  offset: number;
  limit: number;
  actions: AnalysisActionItem[];
}
