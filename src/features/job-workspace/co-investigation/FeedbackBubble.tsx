/**
 * Scientist feedback response card rendered as a peer item in the Co-Investigation timeline (M3.1).
 *
 * Composes `ThreadCard` with the indented `user` tone and compact spacing.
 */
import { MessageSquare } from 'lucide-react';
import type { FeedbackItem } from '@/api/types/knowledge';
import type { ParsedFeedbackReceived } from '../jobEvents';
import { ThreadCard } from './ThreadCard';

export interface FeedbackBubbleProps {
  iteration: number;
  feedbackEntries: readonly FeedbackItem[];
  receivedEvent: ParsedFeedbackReceived | null;
}

/** Renders the scientist's submitted guidance or timeout/continue outcome for a turn. */
export function FeedbackBubble({
  iteration,
  feedbackEntries,
  receivedEvent,
}: FeedbackBubbleProps) {
  if (feedbackEntries.length === 0 && !receivedEvent) return null;

  const outcome = receivedEvent?.data.outcome;
  const outcomeTone =
    outcome === 'finish'
      ? 'badge-success'
      : outcome?.includes('timeout')
        ? 'badge-warn'
        : 'badge-info';

  const timestamp = feedbackEntries[0]?.submitted_at || receivedEvent?.ts || null;

  return (
    <ThreadCard
      tone="user"
      indent
      compact
      kicker={
        <div className="row gap-xs">
          <MessageSquare size={13} className="muted" />
          <span style={{ fontWeight: 600, fontSize: 12 }}>Scientist Response</span>
          <span className="badge badge-neutral">After Iter {iteration}</span>
          {outcome && <span className={`badge ${outcomeTone}`}>{outcome}</span>}
        </div>
      }
      timestamp={timestamp}
      timestampFormat="full"
    >
      {feedbackEntries.length > 0 ? (
        feedbackEntries.map((fb, idx) => (
          <div key={idx} className="text-sm" style={{ whiteSpace: 'pre-wrap' }}>
            {fb.text}
          </div>
        ))
      ) : (
        <div className="text-xs muted">
          {receivedEvent?.data.has_feedback
            ? 'Feedback submitted.'
            : `Continued via ${outcome || 'default action'} (no additional text guidance).`}
        </div>
      )}
    </ThreadCard>
  );
}
