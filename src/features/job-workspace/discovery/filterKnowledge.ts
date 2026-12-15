/**
 * Pure iteration-filtering and stage-indexing helpers for the Discovery Dashboard (M3.2).
 *
 * Keeps derived knowledge slicing logic outside React components so M3.2a–M3.2f
 * sub-views receive pre-filtered, iteration-scoped collections cleanly.
 */
import type {
  FeedbackItem,
  FindingItem,
  HypothesisItem,
  IterationSummaryItem,
  JobKnowledgeResponse,
  LiteratureItem,
  LiteratureSearchItem,
  VisualizationItem,
} from '@/api/types/knowledge';
import type { StageResult } from '@/api/types/pipeline';

/** Iteration-filtered slices of `JobKnowledgeResponse` passed into M3.2a–M3.2f sub-views. */
export interface FilteredKnowledge {
  summaries: IterationSummaryItem[];
  hypotheses: HypothesisItem[];
  findings: FindingItem[];
  literature: LiteratureItem[];
  searches: LiteratureSearchItem[];
  visualizations: VisualizationItem[];
  feedback: FeedbackItem[];
  totalActions: number;
}

/** Extracts the 1-based iteration number from a stage record (top-level or `metadata.iteration`). */
export function getStageIteration(stage: StageResult): number | null {
  if (typeof stage.iteration === 'number' && stage.iteration >= 1) return stage.iteration;
  const metaIter = stage.metadata?.iteration;
  if (typeof metaIter === 'number' && metaIter >= 1) return metaIter;
  return null;
}

/** Locates the `summary.md` / `iteration_summary` artifact path attached to a stage, if any. */
export function getSummaryArtifactPath(stage: StageResult | null | undefined): string | null {
  if (!stage) return null;
  const ref =
    stage.artifacts.find((a) => a.kind === 'iteration_summary') ??
    stage.artifacts.find((a) => a.path.endsWith('summary.md'));
  return ref?.path ?? null;
}

/** Locates the structured `summary.json` artifact path attached to a stage, if any. */
export function getSummaryJsonArtifactPath(stage: StageResult | null | undefined): string | null {
  if (!stage) return null;
  const ref =
    stage.artifacts.find((a) => a.kind === 'structured_json') ??
    stage.artifacts.find((a) => a.path.endsWith('summary.json'));
  return ref?.path ?? null;
}

/** Indexes `after_iteration` / `iteration_summary` stage results by 1-based iteration number. */
export function indexStagesByIteration(stages: readonly StageResult[]): Map<number, StageResult> {
  const map = new Map<number, StageResult>();
  for (const stage of stages) {
    const iter = getStageIteration(stage);
    if (iter != null) map.set(iter, stage);
  }
  return map;
}

/** Collects a sorted list of all 1-based iteration numbers present across knowledge & stages. */
export function collectAvailableIterations(
  knowledge: JobKnowledgeResponse | null,
  pluginStagesByIter: ReadonlyMap<number, StageResult>,
): number[] {
  const iters = new Set<number>();
  if (knowledge) {
    for (let i = 1; i <= knowledge.current_iteration; i += 1) iters.add(i);
    for (const s of knowledge.iteration_summaries) iters.add(s.iteration);
    for (const h of knowledge.hypotheses) {
      iters.add(h.iteration_proposed);
      if (h.tested_at_iteration != null) iters.add(h.tested_at_iteration);
    }
    for (const f of knowledge.findings) iters.add(f.iteration_discovered);
    for (const l of knowledge.literature) {
      if (l.retrieved_at_iteration != null) iters.add(l.retrieved_at_iteration);
    }
    for (const s of knowledge.literature_searches) iters.add(s.iteration);
    for (const v of knowledge.visualizations) {
      if (v.iteration != null) iters.add(v.iteration);
    }
    for (const k of Object.keys(knowledge.action_counts || {})) {
      const n = Number(k);
      if (Number.isInteger(n) && n >= 1) iters.add(n);
    }
  }
  for (const iter of pluginStagesByIter.keys()) {
    iters.add(iter);
  }
  return Array.from(iters).sort((a, b) => a - b);
}

/** Filters `knowledge` (plus plugin iteration summary fallbacks) to `selectedIteration` or all iterations. */
export function filterKnowledgeByIteration(
  knowledge: JobKnowledgeResponse | null,
  pluginStagesByIter: ReadonlyMap<number, StageResult>,
  selectedIteration: number | null,
): FilteredKnowledge {
  if (!knowledge) {
    return {
      summaries: [],
      hypotheses: [],
      findings: [],
      literature: [],
      searches: [],
      visualizations: [],
      feedback: [],
      totalActions: 0,
    };
  }

  const iter = selectedIteration;
  const baseSummaries =
    iter == null
      ? knowledge.iteration_summaries
      : knowledge.iteration_summaries.filter((s) => s.iteration === iter);

  // Merge plugin `iteration_summary` stages for iterations that lack an inline agent summary.
  const seenSummaryIters = new Set(baseSummaries.map((s) => s.iteration));
  const extraPluginSummaries: IterationSummaryItem[] = [];
  for (const [stageIter, stage] of pluginStagesByIter.entries()) {
    if (iter != null && stageIter !== iter) continue;
    if (seenSummaryIters.has(stageIter)) continue;
    const metaHeadline =
      typeof stage.metadata?.headline === 'string' && stage.metadata.headline.trim()
        ? stage.metadata.headline.trim()
        : '';
    const metaBody =
      typeof stage.metadata?.body_markdown === 'string' ? stage.metadata.body_markdown.trim() : '';
    extraPluginSummaries.push({
      iteration: stageIter,
      strapline: metaHeadline || stage.summary || `Iteration ${stageIter} Briefing`,
      summary: metaBody,
      created_at: null,
    });
  }
  const summaries = [...baseSummaries, ...extraPluginSummaries].sort(
    (a, b) => a.iteration - b.iteration,
  );

  const hypotheses =
    iter == null
      ? knowledge.hypotheses
      : knowledge.hypotheses.filter(
          (h) => h.iteration_proposed === iter || h.tested_at_iteration === iter,
        );
  const findings =
    iter == null
      ? knowledge.findings
      : knowledge.findings.filter((f) => f.iteration_discovered === iter);
  const literature =
    iter == null
      ? knowledge.literature
      : knowledge.literature.filter((l) => l.retrieved_at_iteration === iter);
  const searches =
    iter == null
      ? knowledge.literature_searches
      : knowledge.literature_searches.filter((s) => s.iteration === iter);
  const visualizations =
    iter == null
      ? knowledge.visualizations
      : knowledge.visualizations.filter((v) => v.iteration === iter);
  const feedback =
    iter == null
      ? knowledge.feedback_history
      : knowledge.feedback_history.filter((fb) => fb.after_iteration === iter);

  let totalActions = 0;
  for (const [k, perType] of Object.entries(knowledge.action_counts || {})) {
    if (iter != null && Number(k) !== iter) continue;
    for (const n of Object.values(perType || {})) {
      totalActions += n;
    }
  }

  return {
    summaries,
    hypotheses,
    findings,
    literature,
    searches,
    visualizations,
    feedback,
    totalActions,
  };
}
