/**
 * Pure parsers for structured co-investigation SSE event payloads (M2.3 / M3.1).
 *
 * Kept outside `CoInvestigationPanel` so the Job Workspace Shell (`M2.3`) can
 * render `awaiting_feedback` callout banners without depending on `M3.1`.
 */
import type {
  AwaitingFeedbackEventData,
  FeedbackReceivedEventData,
  JobEvent,
} from '@/api/types/pipeline';

/** Parsed `awaiting_feedback` SSE frame with sequence metadata. */
export interface ParsedAwaitingFeedback {
  ts: string;
  seq: number;
  data: AwaitingFeedbackEventData;
}

/** Parsed `feedback_received` SSE frame with sequence metadata. */
export interface ParsedFeedbackReceived {
  ts: string;
  seq: number;
  data: FeedbackReceivedEventData;
}

/** Parses an `awaiting_feedback` `JobEvent` into a strongly typed structure, or returns `null`. */
export function parseAwaitingFeedbackEvent(evt: JobEvent): ParsedAwaitingFeedback | null {
  if (evt.event !== 'awaiting_feedback') return null;
  const d = evt.data;
  const iteration = typeof d.iteration === 'number' ? d.iteration : 0;
  if (iteration < 1) return null;
  return {
    ts: evt.ts,
    seq: evt.seq,
    data: {
      iteration,
      max_iterations: typeof d.max_iterations === 'number' ? d.max_iterations : iteration,
      headline: typeof d.headline === 'string' ? d.headline : '',
      body_markdown: typeof d.body_markdown === 'string' ? d.body_markdown : '',
      summary: typeof d.summary === 'string' ? d.summary : '',
      summary_artifact:
        typeof d.summary_artifact === 'string' && d.summary_artifact ? d.summary_artifact : null,
      summary_json_artifact:
        typeof d.summary_json_artifact === 'string' && d.summary_json_artifact
          ? d.summary_json_artifact
          : null,
      visualizations: Array.isArray(d.visualizations)
        ? d.visualizations.filter((v): v is string => typeof v === 'string' && Boolean(v))
        : [],
      ready_to_conclude: d.ready_to_conclude === true,
      completion_confidence:
        typeof d.completion_confidence === 'string' ? d.completion_confidence : 'low',
      completion_reason: typeof d.completion_reason === 'string' ? d.completion_reason : '',
      suggested_next_steps: Array.isArray(d.suggested_next_steps)
        ? d.suggested_next_steps.filter((s): s is string => typeof s === 'string' && Boolean(s))
        : [],
      timeout_seconds: typeof d.timeout_seconds === 'number' ? d.timeout_seconds : null,
      on_feedback_timeout:
        typeof d.on_feedback_timeout === 'string' ? d.on_feedback_timeout : null,
    },
  };
}

/** Parses a `feedback_received` `JobEvent` into a strongly typed structure, or returns `null`. */
export function parseFeedbackReceivedEvent(evt: JobEvent): ParsedFeedbackReceived | null {
  if (evt.event !== 'feedback_received') return null;
  const d = evt.data;
  const iteration = typeof d.iteration === 'number' ? d.iteration : 0;
  if (iteration < 1) return null;
  return {
    ts: evt.ts,
    seq: evt.seq,
    data: {
      iteration,
      outcome: typeof d.outcome === 'string' ? d.outcome : '',
      raw_outcome: typeof d.raw_outcome === 'string' ? d.raw_outcome : '',
      has_feedback: d.has_feedback === true,
    },
  };
}
