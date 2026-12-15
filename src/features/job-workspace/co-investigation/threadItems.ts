/**
 * Chronological timeline item model for the Co-Investigation feed (M3.1).
 *
 * Interleaves per-iteration activity cards, iteration summary briefings,
 * completion readiness cards, and scientist feedback bubbles into a single
 * discriminated union (`ThreadItem[]`).
 */
import type { AnalysisActionItem, FeedbackItem } from '@/api/types/knowledge';
import type { JobEvent, JobStagesResponse } from '@/api/types/pipeline';
import {
  buildActivityItems,
  extractEventIteration,
  summarizeActivity,
  type ActivityItem,
  type ActivitySummary,
} from '../activity/activityModel';
import type { ParsedFeedbackReceived } from '../jobEvents';
import { extractReviewStages, type ParsedReviewStage } from '../review/reviewModel';
import type { TurnData } from './buildTurns';

/** Per-iteration unified activity card (actions + SSE lifecycle events). */
export interface ActivityThreadItem {
  kind: 'activity';
  id: string;
  iteration: number;
  ts: string | null;
  items: ActivityItem[];
  summary: ActivitySummary;
  /** True while the agent is actively executing inside this iteration (defaults card to All view). */
  isLive: boolean;
}

/** Agent briefing card emitted at the end of an investigation iteration. */
export interface IterationSummaryThreadItem {
  kind: 'iteration_summary';
  id: string;
  iteration: number;
  ts: string | null;
  turn: TurnData;
}

/** Completion readiness assessment paired with an iteration turn until Continue / Finish is sent. */
export interface CompletionReadinessThreadItem {
  kind: 'completion_readiness';
  id: string;
  iteration: number;
  ts: string | null;
  readyToConclude: boolean | null;
  completionConfidence: string | null;
  completionReason: string;
  /** True when the scientist (or timeout policy) has already responded for this iteration. */
  hasResponse: boolean;
}

/** Scientist feedback or timeout/continue response emitted after an iteration. */
export interface FeedbackThreadItem {
  kind: 'feedback';
  id: string;
  iteration: number;
  ts: string | null;
  feedbackEntries: FeedbackItem[];
  receivedEvent: ParsedFeedbackReceived | null;
}

/** Pipeline review or lifecycle stage card (e.g. `before_report`, `after_report`, revision rounds). */
export interface ReviewThreadItem {
  kind: 'review';
  id: string;
  revisionRound: number;
  ts: string | null;
  review: ParsedReviewStage;
}

/**
 * Discriminated union of all cards rendered in the Co-Investigation timeline.
 *
 * Adding a new card type requires three steps:
 * 1. Add a union member here.
 * 2. Emit it in `buildThreadItems()`.
 * 3. Add a matching `case` in `ThreadItemRenderer.tsx`.
 */
export type ThreadItem =
  | ActivityThreadItem
  | IterationSummaryThreadItem
  | CompletionReadinessThreadItem
  | FeedbackThreadItem
  | ReviewThreadItem;

/** Inputs required to assemble the chronological `ThreadItem[]` feed. */
export interface BuildThreadItemsInput {
  turns: readonly TurnData[];
  stages?: JobStagesResponse | null;
  actions: readonly AnalysisActionItem[];
  events: readonly JobEvent[];
  actionCounts?: Record<string, Record<string, number>>;
  currentIteration: number;
  /** True only while the agent is actively executing discovery steps (`job.status === 'running'`). */
  isRunningIteration: boolean;
}

/**
 * Assembles an ordered list of peer `ThreadItem` entries across all known iterations.
 *
 * Chronological order within each iteration:
 * 1. `activity` (live stream while running, auto-collapses to summary once iteration advances)
 * 2. `iteration_summary`
 * 3. `completion_readiness` (shown standalone while paused, collapses into turn footer after response)
 * 4. `feedback` (scientist response bubble)
 */
export function buildThreadItems({
  turns,
  stages = null,
  actions,
  events,
  actionCounts,
  currentIteration,
  isRunningIteration,
}: BuildThreadItemsInput): ThreadItem[] {
  const turnByIter = new Map<number, TurnData>();
  const iterSet = new Set<number>();
  let latestCompletedIter = 0;

  for (const turn of turns) {
    turnByIter.set(turn.iteration, turn);
    iterSet.add(turn.iteration);
    if (turn.stage || turn.knowledgeSummary || turn.awaitingEvent) {
      latestCompletedIter = Math.max(latestCompletedIter, turn.iteration);
    }
  }
  for (const act of actions) {
    if (act.iteration >= 1) iterSet.add(act.iteration);
  }
  for (const evt of events) {
    const it = extractEventIteration(evt);
    if (it != null) iterSet.add(it);
  }
  for (const [iterKey, perType] of Object.entries(actionCounts || {})) {
    const n = Number(iterKey);
    const total = Object.values(perType || {}).reduce((sum, c) => sum + c, 0);
    if (Number.isInteger(n) && n >= 1 && total > 0) iterSet.add(n);
  }

  // Handle `current_iteration === 0` at start of Iteration 1 or lagging `current_iteration`
  // immediately after Continue starts Iteration N+1.
  const activeIteration = isRunningIteration
    ? Math.max(1, currentIteration, latestCompletedIter + 1)
    : null;
  if (activeIteration != null) {
    iterSet.add(activeIteration);
  }

  const allReviews = extractReviewStages(stages);
  const preDiscoveryReviews = allReviews.filter(
    (r) => r.stage.revision_round === 0 && r.stage.hook === 'on_job_start',
  );
  const postDiscoveryReviews = allReviews.filter(
    (r) => !(r.stage.revision_round === 0 && r.stage.hook === 'on_job_start'),
  );

  const sortedIters = Array.from(iterSet).sort((a, b) => a - b);
  const items: ThreadItem[] = [];

  preDiscoveryReviews.forEach((review, idx) => {
    items.push({
      kind: 'review',
      id: `review-start-${review.stage.plugin_name}-${idx}`,
      revisionRound: review.stage.revision_round,
      ts: null,
      review,
    });
  });

  for (const iter of sortedIters) {
    const turn = turnByIter.get(iter) ?? null;
    const iterActivityItems = buildActivityItems(actions, events, { iteration: iter });
    const iterActivitySummary = summarizeActivity(iterActivityItems, actionCounts, iter);
    const hasTurnSummary = Boolean(
      turn && (turn.stage || turn.knowledgeSummary || turn.awaitingEvent),
    );
    const isLive = activeIteration != null && iter === activeIteration && !hasTurnSummary;

    if (iterActivityItems.length > 0 || iterActivitySummary.totalActions > 0 || isLive) {
      items.push({
        kind: 'activity',
        id: `activity-${iter}`,
        iteration: iter,
        ts: iterActivityItems[0]?.ts ?? null,
        items: iterActivityItems,
        summary: iterActivitySummary,
        isLive,
      });
    }

    if (!turn) continue;

    const turnTs = turn.awaitingEvent?.ts ?? turn.knowledgeSummary?.created_at ?? null;
    const hasResponse = turn.feedbackEntries.length > 0 || turn.receivedEvent !== null;

    items.push({
      kind: 'iteration_summary',
      id: `iter-${turn.iteration}`,
      iteration: turn.iteration,
      ts: turnTs,
      turn,
    });

    const hasReadiness =
      turn.readyToConclude !== null ||
      Boolean(turn.completionConfidence) ||
      Boolean(turn.completionReason);

    if (hasReadiness) {
      items.push({
        kind: 'completion_readiness',
        id: `readiness-${turn.iteration}`,
        iteration: turn.iteration,
        ts: turnTs,
        readyToConclude: turn.readyToConclude,
        completionConfidence: turn.completionConfidence,
        completionReason: turn.completionReason,
        hasResponse,
      });
    }

    if (hasResponse) {
      items.push({
        kind: 'feedback',
        id: `feedback-${turn.iteration}`,
        iteration: turn.iteration,
        ts: turn.feedbackEntries[0]?.submitted_at ?? turn.receivedEvent?.ts ?? null,
        feedbackEntries: turn.feedbackEntries,
        receivedEvent: turn.receivedEvent,
      });
    }
  }

  postDiscoveryReviews.forEach((review, idx) => {
    items.push({
      kind: 'review',
      id: `review-r${review.stage.revision_round}-${review.stage.plugin_name}-${review.stage.hook ?? 'stage'}-${idx}`,
      revisionRound: review.stage.revision_round,
      ts: null,
      review,
    });
  });

  return items;
}
