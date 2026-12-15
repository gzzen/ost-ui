/**
 * Chronological timeline item model for the Co-Investigation feed (M3.1).
 *
 * Flattens per-iteration turns and scientist responses into a single
 * discriminated union (`ThreadItem[]`) so future feed cards (e.g. `review`,
 * `action`, `report_version`, `approval_gate`) can interleave naturally without
 * nesting inside `IterationTurnCard`.
 */
import type { FeedbackItem } from '@/api/types/knowledge';
import type { ParsedFeedbackReceived } from '../jobEvents';
import type { TurnData } from './buildTurns';

/** Agent briefing card emitted at the end of an investigation iteration. */
export interface IterationSummaryThreadItem {
  kind: 'iteration_summary';
  id: string;
  iteration: number;
  ts: string | null;
  turn: TurnData;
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

/**
 * Discriminated union of all historical cards rendered in the Co-Investigation timeline.
 *
 * Adding a new card type requires three steps:
 * 1. Add a union member here.
 * 2. Emit it in `buildThreadItems()`.
 * 3. Add a matching `case` in `ThreadItemRenderer.tsx`.
 */
export type ThreadItem = IterationSummaryThreadItem | FeedbackThreadItem;

/**
 * Flattens sorted `TurnData[]` into an ordered list of peer `ThreadItem` entries.
 *
 * Each iteration emits an `iteration_summary` item followed (when a response or
 * timeout outcome exists) by a peer `feedback` item.
 */
export function buildThreadItems(turns: readonly TurnData[]): ThreadItem[] {
  const items: ThreadItem[] = [];

  for (const turn of turns) {
    items.push({
      kind: 'iteration_summary',
      id: `iter-${turn.iteration}`,
      iteration: turn.iteration,
      ts: turn.awaitingEvent?.ts ?? turn.knowledgeSummary?.created_at ?? null,
      turn,
    });

    if (turn.feedbackEntries.length > 0 || turn.receivedEvent !== null) {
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

  return items;
}
