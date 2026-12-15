/**
 * Co-investigation pause callout banner (M2.3).
 *
 * Shown whenever a job is in `awaiting_feedback` and the user is viewing a
 * different tab (or before M3.1 is mounted), surfacing the paused iteration,
 * readiness badge, summary snippet, and an optional jump-to-respond button.
 */
import { MessageSquare } from 'lucide-react';
import type { ParsedAwaitingFeedback } from './jobEvents';

export interface AwaitingFeedbackBannerProps {
  currentIteration: number;
  latestAwaitingEvent: ParsedAwaitingFeedback | null;
  /** Optional handler to switch to the Co-Investigation tab (M3.1) when mounted. */
  onReviewAndRespond?: () => void;
}

/** Warning banner highlighting that an investigation is paused awaiting scientist feedback. */
export function AwaitingFeedbackBanner({
  currentIteration,
  latestAwaitingEvent,
  onReviewAndRespond,
}: AwaitingFeedbackBannerProps) {
  const pausedIteration = latestAwaitingEvent?.data.iteration ?? Math.max(1, currentIteration);
  const bannerSummary =
    latestAwaitingEvent?.data.headline || latestAwaitingEvent?.data.summary || '';

  return (
    <div className="banner banner-warn" style={{ alignItems: 'center' }}>
      <div className="row" style={{ gap: 8, flex: 1 }}>
        <span className="dot dot-warn dot-pulse" />
        <span style={{ fontWeight: 600 }}>Paused after Iteration {pausedIteration}</span>
        {latestAwaitingEvent?.data.ready_to_conclude && (
          <span className="badge badge-success">Ready to conclude</span>
        )}
        {bannerSummary && (
          <span className="text-xs" style={{ color: 'var(--ink)' }}>
            {bannerSummary}
          </span>
        )}
      </div>

      {onReviewAndRespond && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onReviewAndRespond}
        >
          <MessageSquare size={13} />
          Review &amp; Respond
        </button>
      )}
    </div>
  );
}
