/**
 * Exhaustive card dispatcher for the Co-Investigation timeline (M3.1).
 *
 * Maps each `ThreadItem` variant to its concrete card component while passing
 * shared workspace context (`ThreadRenderContext`).
 */
import { ActivityCard } from '../activity';
import { ReviewCard } from '../review';
import { CompletionReadinessCard } from './CompletionReadinessCard';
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
  liveAgentStatus: string | null;
  activityLoading: boolean;
  activityOutputChars: number;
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
    case 'activity':
      return (
        <ActivityCard
          iteration={item.iteration}
          items={item.items}
          isLive={item.isLive}
          liveAgentStatus={item.isLive ? context.liveAgentStatus : null}
          loading={context.activityLoading}
          outputChars={context.activityOutputChars}
          onOpenArtifact={context.onOpenArtifact}
        />
      );

    case 'iteration_summary': {
      const { turn } = item;
      const hasResponded =
        turn.feedbackEntries.length > 0 ||
        turn.receivedEvent != null ||
        turn.iteration < context.currentIteration ||
        (context.lastSubmittedIteration != null &&
          context.lastSubmittedIteration >= turn.iteration) ||
        !context.isJobActive;
      const isActivePause =
        context.isAwaitingFeedback && turn.iteration === context.pausedIteration && !hasResponded;

      return (
        <IterationTurnCard
          jobId={context.jobId}
          turn={turn}
          isCurrentPaused={isActivePause}
          canShowAppendices={hasResponded}
          onOpenArtifact={context.onOpenArtifact}
        />
      );
    }

    case 'completion_readiness': {
      // Mutually exclusive with `IterationTurnCard`'s collapsed readiness appendix:
      // shown standalone while paused, then collapsed into the turn card after Continue / Finish.
      const hasResponded =
        item.hasResponse ||
        item.iteration < context.currentIteration ||
        (context.lastSubmittedIteration != null &&
          context.lastSubmittedIteration >= item.iteration) ||
        !context.isJobActive;
      const isActivePause =
        context.isAwaitingFeedback && item.iteration === context.pausedIteration && !hasResponded;

      if (!isActivePause) return null;

      return (
        <CompletionReadinessCard
          readyToConclude={item.readyToConclude}
          completionConfidence={item.completionConfidence}
          completionReason={item.completionReason}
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

    case 'review':
      return (
        <ReviewCard
          jobId={context.jobId}
          review={item.review}
          onOpenArtifact={context.onOpenArtifact}
        />
      );

    default:
      return assertNeverItem(item);
  }
}
