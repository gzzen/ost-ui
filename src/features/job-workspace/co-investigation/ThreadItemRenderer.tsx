/**
 * Exhaustive card dispatcher for the Co-Investigation timeline (M3.1).
 *
 * Maps each `ThreadItem` variant to its concrete card component while passing
 * shared workspace context (`ThreadRenderContext`).
 */
import { FeedbackBubble } from './FeedbackBubble';
import { IterationTurnCard } from './IterationTurnCard';
import type { ThreadItem } from './threadItems';

/** Shared job and interaction context passed to timeline card renderers. */
export interface ThreadRenderContext {
  jobId: string;
  currentIteration: number;
  isAwaitingFeedback: boolean;
  isJobActive: boolean;
  pausedIteration: number | null;
  lastSubmittedIteration: number | null;
  onOpenArtifact: (relPath: string) => void;
}

export interface ThreadItemRendererProps {
  item: ThreadItem;
  context: ThreadRenderContext;
}

/** Compile-time exhaustiveness guard for `ThreadItem['kind']` switches. */
function assertNeverItem(item: never): null {
  void item;
  return null;
}

/** Renders the appropriate card component for a single `ThreadItem`. */
export function ThreadItemRenderer({ item, context }: ThreadItemRendererProps) {
  switch (item.kind) {
    case 'iteration_summary': {
      const { turn } = item;
      const isCurrentPaused =
        context.isAwaitingFeedback && turn.iteration === context.pausedIteration;
      const hasResponded =
        turn.feedbackEntries.length > 0 ||
        turn.receivedEvent != null ||
        turn.iteration < context.currentIteration ||
        (context.lastSubmittedIteration != null &&
          context.lastSubmittedIteration >= turn.iteration) ||
        !context.isJobActive;

      return (
        <IterationTurnCard
          jobId={context.jobId}
          turn={turn}
          isCurrentPaused={isCurrentPaused}
          canShowSuggestionsAppendix={hasResponded}
          onOpenArtifact={context.onOpenArtifact}
        />
      );
    }

    case 'feedback':
      return (
        <FeedbackBubble
          iteration={item.iteration}
          feedbackEntries={item.feedbackEntries}
          receivedEvent={item.receivedEvent}
        />
      );

    default:
      return assertNeverItem(item);
  }
}
