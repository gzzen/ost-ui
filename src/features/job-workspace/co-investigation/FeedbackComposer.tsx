/**
 * Live scientist feedback composer rendered while a job is paused in `awaiting_feedback` (M3.1).
 *
 * Hosts the quick-insert suggested next steps chips, optional guidance textarea,
 * optional `extra_iterations` override, live timeout countdown, and
 * `Continue Discovery` / `Finish & Write Report` submission actions.
 */
import { useEffect, useState } from 'react';
import { Clock, Flag, Play, Plus, Send } from 'lucide-react';
import { ApiError } from '@/api/http';
import type { FeedbackAction, JobFeedbackResponse } from '@/api/types/pipeline';
import { ErrorBanner } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { formatCountdown } from './buildTurns';
import { ThreadCard } from './ThreadCard';

export interface FeedbackComposerProps {
  jobId: string;
  pausedIteration: number;
  maxIterations: number;
  suggestedNextSteps: readonly string[];
  recommendedFinish: boolean;
  timeoutInfo: { remainingSec: number; policy: string } | null;
  onSubmitted: (res: JobFeedbackResponse) => void;
}

/** Interactive composer submitting `POST /api/v1/jobs/{jobId}/feedback`. */
export function FeedbackComposer({
  jobId,
  pausedIteration,
  maxIterations,
  suggestedNextSteps,
  recommendedFinish,
  timeoutInfo,
  onSubmitted,
}: FeedbackComposerProps) {
  const { client } = useApp();
  const [feedbackText, setFeedbackText] = useState('');
  const [extraIterations, setExtraIterations] = useState('');
  const [submittingAction, setSubmittingAction] = useState<FeedbackAction | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [capReached, setCapReached] = useState(false);

  // Reset admin-cap state if a new pause iteration begins.
  useEffect(() => {
    setCapReached(false);
  }, [pausedIteration]);

  const atHorizon = pausedIteration >= maxIterations;

  const insertSuggestion = (step: string) => {
    setFeedbackText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return step;
      if (trimmed.includes(step)) return prev;
      return `${trimmed}\n- ${step}`;
    });
  };

  const handleSubmit = async (action: FeedbackAction) => {
    setSubmitError(null);

    let parsedExtra: number | null = null;
    if (action === 'continue' && extraIterations.trim() !== '') {
      const val = Number(extraIterations);
      if (!Number.isInteger(val) || val < 1 || val > 20) {
        setSubmitError('extra_iterations must be an integer between 1 and 20.');
        return;
      }
      parsedExtra = val;
    }

    setSubmittingAction(action);
    try {
      const res = await client.submitJobFeedback(jobId, {
        action,
        feedback: feedbackText.trim(),
        extra_iterations: parsedExtra,
      });
      setFeedbackText('');
      setExtraIterations('');
      setCapReached(false);
      onSubmitted(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && action === 'continue') {
        setCapReached(true);
      }
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <ThreadCard
      className="coinv-composer"
      kicker={
        <div className="row gap-sm">
          <span className="badge badge-warn">
            <span className="dot dot-warn dot-pulse" />
            awaiting_feedback
          </span>
          <span style={{ fontWeight: 600, fontSize: 14 }}>
            Respond after Iteration {pausedIteration}
          </span>
          {atHorizon && (
            <span className="badge badge-info">
              At horizon ({pausedIteration}/{maxIterations}) — Continue auto-extends
            </span>
          )}
        </div>
      }
      headerActions={
        timeoutInfo ? (
          <span
            className="badge badge-neutral"
            title={`If no response arrives before timeout, pipeline applies on_feedback_timeout="${timeoutInfo.policy}"`}
          >
            <Clock size={11} />
            Auto-{timeoutInfo.policy} in {formatCountdown(timeoutInfo.remainingSec)}
          </span>
        ) : undefined
      }
    >

      <ErrorBanner message={submitError} onDismiss={() => setSubmitError(null)} />

      {capReached && (
        <div className="banner banner-warn text-xs">
          This job has reached the administrator iteration limit. Choose{' '}
          <strong>Finish &amp; Write Report</strong> to conclude discovery and compile the final
          report.
        </div>
      )}

      {suggestedNextSteps.length > 0 && (
        <div className="stack gap-xs">
          <span className="field-label">Quick-insert suggested next steps</span>
          <div className="row gap-xs">
            {suggestedNextSteps.map((step, idx) => (
              <button
                key={idx}
                type="button"
                className="suggestion-chip"
                onClick={() => insertSuggestion(step)}
                disabled={submittingAction !== null}
              >
                <Plus size={12} style={{ flexShrink: 0 }} />
                <span>{step}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="field">
        <span className="field-label">
          <span>
            Guidance{' '}
            <span className="field-hint">
              (optional — injected into next iteration or final report prompt)
            </span>
          </span>
          {feedbackText.length > 500 && (
            <span className="field-hint mono">{feedbackText.length} / 10,000</span>
          )}
        </span>
        <textarea
          className="textarea"
          style={{ minHeight: 92 }}
          maxLength={10000}
          placeholder={
            recommendedFinish
              ? 'Optional closing instructions for final_report.md (or guide another iteration)…'
              : 'e.g. Stratify by age > 60, check confounders, or test a specific hypothesis…'
          }
          value={feedbackText}
          onChange={(e) => setFeedbackText(e.target.value)}
          disabled={submittingAction !== null}
        />
      </label>

      <div className="row-between" style={{ alignItems: 'flex-end' }}>
        <label className="field" style={{ width: 220 }}>
          <span className="field-label">
            Extra iterations <span className="field-hint">(optional, 1–20)</span>
          </span>
          <input
            type="number"
            className="input input-sm"
            min={1}
            max={20}
            placeholder={atHorizon ? 'auto (+1 at horizon)' : 'keep current max'}
            value={extraIterations}
            onChange={(e) => setExtraIterations(e.target.value)}
            disabled={submittingAction !== null || capReached}
          />
        </label>

        <div className="row gap-sm">
          <button
            type="button"
            className={`btn ${!recommendedFinish && !capReached ? 'btn-primary' : ''}`}
            onClick={() => void handleSubmit('continue')}
            disabled={submittingAction !== null || capReached}
          >
            {submittingAction === 'continue' ? (
              'Continuing…'
            ) : (
              <>
                <Play size={13} />
                Continue Discovery
              </>
            )}
          </button>

          <button
            type="button"
            className={`btn ${recommendedFinish || capReached ? 'btn-primary' : ''}`}
            onClick={() => void handleSubmit('finish')}
            disabled={submittingAction !== null}
          >
            {submittingAction === 'finish' ? (
              'Starting Report…'
            ) : (
              <>
                <Flag size={13} />
                Finish &amp; Write Report
              </>
            )}
          </button>
        </div>
      </div>

      <div className="text-xs subtle">
        <Send size={11} style={{ verticalAlign: '-1px', marginRight: 5 }} />
        Submits <span className="mono">POST /api/v1/jobs/{jobId.slice(0, 8)}…/feedback</span>{' '}
        (requires ownership or <span className="mono">edit</span> share).
      </div>
    </ThreadCard>
  );
}
