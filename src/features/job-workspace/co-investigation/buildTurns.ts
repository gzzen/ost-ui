/**
 * Pure turn-assembly and formatting helpers for the Co-Investigation Thread (M3.1).
 *
 * Merges `after_iteration` stage results, knowledge iteration summaries,
 * visualizations, feedback history, and `awaiting_feedback` / `feedback_received`
 * SSE events into a chronological `TurnData[]` list.
 */
import type {
  FeedbackItem,
  IterationSummaryItem,
  JobKnowledgeResponse,
  VisualizationItem,
} from '@/api/types/knowledge';
import type {
  JobEvent,
  JobStagesResponse,
  StageResult,
} from '@/api/types/pipeline';
import {
  getStageIteration,
  getSummaryArtifactPath,
  getSummaryJsonArtifactPath,
} from '../discovery/filterKnowledge';
import {
  parseAwaitingFeedbackEvent,
  parseFeedbackReceivedEvent,
  type ParsedAwaitingFeedback,
  type ParsedFeedbackReceived,
} from '../jobEvents';

/** Merged representation of a single iteration turn and its scientist response. */
export interface TurnData {
  iteration: number;
  stage: StageResult | null;
  knowledgeSummary: IterationSummaryItem | null;
  awaitingEvent: ParsedAwaitingFeedback | null;
  receivedEvent: ParsedFeedbackReceived | null;
  feedbackEntries: FeedbackItem[];
  visualizations: Array<{ path: string; title: string }>;
  summaryArtifactPath: string | null;
  summaryJsonArtifactPath: string | null;
  headline: string;
  /** Structured briefing body without appended Visualizations / Readiness / Next Steps sections. */
  bodyMarkdown: string | null;
  readyToConclude: boolean | null;
  completionConfidence: string | null;
  completionReason: string;
  suggestedNextSteps: string[];
  modeUsed: string | null;
  fallbackUsed: boolean;
  model: string | null;
  counts: Record<string, number> | null;
}

/** Indexed SSE `awaiting_feedback` and `feedback_received` maps for a job's event log. */
export interface ParsedCoInvEvents {
  awaitingByIter: Map<number, ParsedAwaitingFeedback>;
  receivedByIter: Map<number, ParsedFeedbackReceived>;
  latestAwaiting: ParsedAwaitingFeedback | null;
}

/** Indexes all `awaiting_feedback` and `feedback_received` SSE frames by iteration number. */
export function parseCoInvestigationEvents(events: readonly JobEvent[]): ParsedCoInvEvents {
  const awaitingByIter = new Map<number, ParsedAwaitingFeedback>();
  const receivedByIter = new Map<number, ParsedFeedbackReceived>();
  let latestAwaiting: ParsedAwaitingFeedback | null = null;

  for (const evt of events) {
    const aw = parseAwaitingFeedbackEvent(evt);
    if (aw) {
      awaitingByIter.set(aw.data.iteration, aw);
      latestAwaiting = aw;
    }
    const rx = parseFeedbackReceivedEvent(evt);
    if (rx) {
      receivedByIter.set(rx.data.iteration, rx);
    }
  }

  return { awaitingByIter, receivedByIter, latestAwaiting };
}

/** Maps a completion confidence string (`high` / `medium` / `low`) to a badge tone. */
export function confidenceTone(confidence: string): 'success' | 'warn' | 'neutral' {
  const c = confidence.toLowerCase();
  if (c === 'high') return 'success';
  if (c === 'medium') return 'warn';
  return 'neutral';
}

/** Formats a remaining timeout countdown in seconds (`14m 32s`, `1h 2m 5s`). */
export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return '0s';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/** Merges stages, knowledge state, and parsed SSE events into sorted per-iteration turns. */
export function buildCoInvestigationTurns(
  stages: JobStagesResponse | null,
  knowledge: JobKnowledgeResponse | null,
  parsedEvents: ParsedCoInvEvents,
): TurnData[] {
  const { awaitingByIter, receivedByIter } = parsedEvents;

  const stageByIter = new Map<number, StageResult>();
  for (const s of stages?.stages ?? []) {
    if (s.plugin_name === 'iteration_summary' || s.hook === 'after_iteration') {
      const it = getStageIteration(s);
      if (it != null) stageByIter.set(it, s);
    }
  }

  const ksSummaryByIter = new Map<number, IterationSummaryItem>();
  for (const s of knowledge?.iteration_summaries ?? []) {
    ksSummaryByIter.set(s.iteration, s);
  }

  const fbByIter = new Map<number, FeedbackItem[]>();
  for (const fb of knowledge?.feedback_history ?? []) {
    const list = fbByIter.get(fb.after_iteration) ?? [];
    list.push(fb);
    fbByIter.set(fb.after_iteration, list);
  }

  const vizByIter = new Map<number, VisualizationItem[]>();
  for (const v of knowledge?.visualizations ?? []) {
    if (v.iteration != null) {
      const list = vizByIter.get(v.iteration) ?? [];
      list.push(v);
      vizByIter.set(v.iteration, list);
    }
  }

  const iterSet = new Set<number>();
  for (const k of stageByIter.keys()) iterSet.add(k);
  for (const k of ksSummaryByIter.keys()) iterSet.add(k);
  for (const k of awaitingByIter.keys()) iterSet.add(k);
  for (const k of receivedByIter.keys()) iterSet.add(k);
  for (const k of fbByIter.keys()) iterSet.add(k);

  const sortedIters = Array.from(iterSet).sort((a, b) => a - b);

  return sortedIters.map((iter) => {
    const stage = stageByIter.get(iter) ?? null;
    const ksSummary = ksSummaryByIter.get(iter) ?? null;
    const awaitingEvent = awaitingByIter.get(iter) ?? null;
    const receivedEvent = receivedByIter.get(iter) ?? null;
    const feedbackEntries = fbByIter.get(iter) ?? [];

    const meta = stage?.metadata ?? {};
    const summaryArtifactPath =
      getSummaryArtifactPath(stage) ?? awaitingEvent?.data.summary_artifact ?? null;
    const summaryJsonArtifactPath =
      getSummaryJsonArtifactPath(stage) ?? awaitingEvent?.data.summary_json_artifact ?? null;

    // Deduplicate plots across stage artifacts, stage metadata, knowledge state, and SSE event.
    const vizSeen = new Set<string>();
    const visualizations: Array<{ path: string; title: string }> = [];
    const addViz = (path: string, title?: string) => {
      if (!path || vizSeen.has(path)) return;
      vizSeen.add(path);
      visualizations.push({ path, title: title || path.split('/').pop() || path });
    };

    for (const art of stage?.artifacts ?? []) {
      if (art.kind === 'plot') addViz(art.path, art.label);
    }
    if (Array.isArray(meta.visualizations)) {
      for (const v of meta.visualizations) {
        if (v && typeof v === 'object') {
          const rec = v as { path?: unknown; title?: unknown; filename?: unknown };
          if (typeof rec.path === 'string') {
            addViz(
              rec.path,
              typeof rec.title === 'string'
                ? rec.title
                : typeof rec.filename === 'string'
                  ? rec.filename
                  : undefined,
            );
          }
        }
      }
    }
    for (const v of vizByIter.get(iter) ?? []) {
      addViz(v.path, v.title || v.filename);
    }
    for (const path of awaitingEvent?.data.visualizations ?? []) {
      addViz(path);
    }

    const readyToConclude =
      typeof meta.ready_to_conclude === 'boolean'
        ? meta.ready_to_conclude
        : awaitingEvent
          ? awaitingEvent.data.ready_to_conclude
          : null;

    const completionConfidence =
      typeof meta.completion_confidence === 'string'
        ? meta.completion_confidence
        : awaitingEvent?.data.completion_confidence || null;

    const completionReason =
      typeof meta.completion_reason === 'string' && meta.completion_reason
        ? meta.completion_reason
        : awaitingEvent?.data.completion_reason || '';

    const suggestedNextSteps =
      Array.isArray(meta.suggested_next_steps) && meta.suggested_next_steps.length > 0
        ? meta.suggested_next_steps.map(String)
        : awaitingEvent?.data.suggested_next_steps ?? [];

    const metaHeadline =
      typeof meta.headline === 'string' && meta.headline.trim() ? meta.headline.trim() : '';
    const headline =
      metaHeadline ||
      stage?.summary ||
      awaitingEvent?.data.headline ||
      ksSummary?.strapline ||
      awaitingEvent?.data.summary ||
      `Iteration ${iter} Summary`;

    const metaBodyMarkdown =
      typeof meta.body_markdown === 'string' && meta.body_markdown.trim()
        ? meta.body_markdown.trim()
        : null;
    const eventBodyMarkdown =
      awaitingEvent?.data.body_markdown && awaitingEvent.data.body_markdown.trim()
        ? awaitingEvent.data.body_markdown.trim()
        : null;
    const bodyMarkdown = metaBodyMarkdown ?? eventBodyMarkdown;

    const counts =
      meta.counts && typeof meta.counts === 'object' && !Array.isArray(meta.counts)
        ? (meta.counts as Record<string, number>)
        : null;

    return {
      iteration: iter,
      stage,
      knowledgeSummary: ksSummary,
      awaitingEvent,
      receivedEvent,
      feedbackEntries,
      visualizations,
      summaryArtifactPath,
      summaryJsonArtifactPath,
      headline,
      bodyMarkdown,
      readyToConclude,
      completionConfidence,
      completionReason,
      suggestedNextSteps,
      modeUsed: typeof meta.mode_used === 'string' ? meta.mode_used : null,
      fallbackUsed: meta.fallback_used === true,
      model: typeof meta.model === 'string' ? meta.model : null,
      counts,
    };
  });
}
