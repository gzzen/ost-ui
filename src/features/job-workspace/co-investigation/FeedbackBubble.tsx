/**
 * Scientist feedback response bubble rendered beneath a completed turn (M3.1).
 */
import { MessageSquare } from 'lucide-react';
import type { FeedbackItem } from '@/api/types/knowledge';
import { formatTimestamp } from '@/utils/format';
import type { ParsedFeedbackReceived } from '../jobEvents';
import './co-investigation.css';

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

  const timestamp = feedbackEntries[0]?.submitted_at || receivedEvent?.ts;

  return (
    <div className="coinv-feedback-bubble stack gap-xs">
      <div className="row-between">
        <div className="row gap-xs">
          <MessageSquare size={13} className="muted" />
          <span style={{ fontWeight: 600, fontSize: 12 }}>Scientist Response</span>
          <span className="badge badge-neutral">After Iter {iteration}</span>
          {outcome && <span className={`badge ${outcomeTone}`}>{outcome}</span>}
        </div>
        {timestamp && (
          <span className="text-xs subtle mono">{formatTimestamp(timestamp)}</span>
        )}
      </div>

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
    </div>
  );
}
