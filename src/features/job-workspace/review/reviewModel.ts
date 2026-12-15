/**
 * Pure review-stage parsing, grouping, and summary helpers shared by
 * Co-Investigation's `ReviewCard` and the workspace `ReviewsPanel` tab (M4.1).
 *
 * Stays plugin-agnostic: treats any stage outside `after_iteration` /
 * `iteration_summary` as a review/lifecycle stage and reads optional structured
 * metadata (`major_issues`, `minor_issues`, `rubric`, `model`) defensively.
 */
import type {
  ArtifactRef,
  JobStagesResponse,
  ReportVersionInfo,
  StageHook,
  StageResult,
  StageVerdict,
} from '@/api/types/pipeline';

/** Normalized view of a single review or lifecycle stage record. */
export interface ParsedReviewStage {
  stage: StageResult;
  majorIssues: string[];
  minorIssues: string[];
  rubric: string | null;
  model: string | null;
  /** Primary Markdown review artifact, if one is attached to this stage. */
  primaryReviewArtifact: ArtifactRef | null;
}

/** Review stages grouped under one revision round, paired with its archived report version if any. */
export interface ReviewRoundGroup {
  revisionRound: number;
  stages: ParsedReviewStage[];
  reportVersion: ReportVersionInfo | null;
}

/** Roll-up stats across all review stages for the `ReviewsPanel` header strip. */
export interface ReviewsSummary {
  totalStages: number;
  totalRounds: number;
  totalMajorIssues: number;
  totalMinorIssues: number;
  verdictCounts: Partial<Record<StageVerdict, number>>;
  hasNeedsRevision: boolean;
}

const HOOK_ORDER: Record<StageHook, number> = {
  on_job_start: 0,
  after_iteration: 1,
  before_report: 2,
  after_report: 3,
  on_job_complete: 4,
};

/** Returns true when a stage belongs to per-iteration summary briefings rather than review rounds. */
export function isIterationSummaryStage(stage: StageResult): boolean {
  return stage.plugin_name === 'iteration_summary' || stage.hook === 'after_iteration';
}

/** Parses optional structured review metadata (`major_issues`, `minor_issues`, `rubric`, `model`). */
export function parseReviewStage(stage: StageResult): ParsedReviewStage {
  const meta = stage.metadata ?? {};
  const majorIssues = Array.isArray(meta.major_issues)
    ? meta.major_issues.map(String).filter(Boolean)
    : [];
  const minorIssues = Array.isArray(meta.minor_issues)
    ? meta.minor_issues.map(String).filter(Boolean)
    : [];
  const rubric = typeof meta.rubric === 'string' && meta.rubric.trim() ? meta.rubric.trim() : null;
  const model = typeof meta.model === 'string' && meta.model.trim() ? meta.model.trim() : null;

  const primaryReviewArtifact =
    stage.artifacts.find((a) => a.kind === 'markdown_review') ??
    stage.artifacts.find((a) => a.path.endsWith('.md')) ??
    null;

  return {
    stage,
    majorIssues,
    minorIssues,
    rubric,
    model,
    primaryReviewArtifact,
  };
}

/** Extracts and orders all non-iteration-summary stages by revision round and lifecycle hook. */
export function extractReviewStages(stages: JobStagesResponse | null): ParsedReviewStage[] {
  const raw = (stages?.stages ?? []).filter((s) => !isIterationSummaryStage(s));
  const sorted = [...raw].sort((a, b) => {
    if (a.revision_round !== b.revision_round) {
      return a.revision_round - b.revision_round;
    }
    const orderA = a.hook ? HOOK_ORDER[a.hook] : 99;
    const orderB = b.hook ? HOOK_ORDER[b.hook] : 99;
    return orderA - orderB;
  });
  return sorted.map(parseReviewStage);
}

/** Groups parsed review stages by `revision_round` and matches archived `report_versions`. */
export function groupReviewRounds(stages: JobStagesResponse | null): ReviewRoundGroup[] {
  const parsed = extractReviewStages(stages);
  const byRound = new Map<number, ParsedReviewStage[]>();

  for (const item of parsed) {
    const round = item.stage.revision_round;
    const list = byRound.get(round) ?? [];
    list.push(item);
    byRound.set(round, list);
  }

  const reportByVersion = new Map<number, ReportVersionInfo>();
  for (const rv of stages?.report_versions ?? []) {
    reportByVersion.set(rv.version, rv);
  }

  return Array.from(byRound.entries())
    .sort(([a], [b]) => a - b)
    .map(([revisionRound, roundStages]) => ({
      revisionRound,
      stages: roundStages,
      // Report versions are 1-indexed (Round 0 -> v1, Round 1 -> v2) when present.
      reportVersion: reportByVersion.get(revisionRound + 1) ?? null,
    }));
}

/** Computes summary totals across a list of parsed review stages. */
export function summarizeReviews(reviewStages: readonly ParsedReviewStage[]): ReviewsSummary {
  const rounds = new Set<number>();
  const verdictCounts: Partial<Record<StageVerdict, number>> = {};
  let totalMajorIssues = 0;
  let totalMinorIssues = 0;

  for (const item of reviewStages) {
    rounds.add(item.stage.revision_round);
    verdictCounts[item.stage.status] = (verdictCounts[item.stage.status] ?? 0) + 1;
    totalMajorIssues += item.majorIssues.length;
    totalMinorIssues += item.minorIssues.length;
  }

  return {
    totalStages: reviewStages.length,
    totalRounds: rounds.size,
    totalMajorIssues,
    totalMinorIssues,
    verdictCounts,
    hasNeedsRevision: Boolean(
      (verdictCounts.revise ?? 0) > 0 || (verdictCounts.error ?? 0) > 0,
    ),
  };
}
