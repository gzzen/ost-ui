/**
 * Single iteration briefing card in the Co-Investigation Thread (M3.1).
 *
 * Fetches `summary.md` via the shared `useArtifact` hook (M1.6), renders inline
 * unembedded plots via `InlinePlotCard`, and pairs the agent briefing with the
 * scientist's `FeedbackBubble`.
 *
 * Suggested Next Steps appendix policy:
 * - While user selection (`FeedbackComposer`) is active on this turn, the gray
 *   appendix and its toggle are completely hidden to avoid duplicating the
 *   composer's clickable suggestion chips.
 * - After a response has been sent (or once the job is terminal), a collapsed-by-
 *   default toggle button reveals the gray bullet list on demand.
 */
import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Sparkles,
} from 'lucide-react';
import { MarkdownView } from '@/components/MarkdownView';
import { useArtifact } from '@/hooks/useArtifact';
import { formatTimeOnly, formatTimestamp } from '@/utils/format';
import { confidenceTone, type TurnData } from './buildTurns';
import './co-investigation.css';
import { FeedbackBubble } from './FeedbackBubble';
import { InlinePlotCard } from './InlinePlotCard';

export interface IterationTurnCardProps {
  jobId: string;
  turn: TurnData;
  /** True when the feedback composer is currently open and waiting for this turn. */
  isCurrentPaused: boolean;
  /** True once a response has been sent for this turn (or the job is terminal). */
  canShowSuggestionsAppendix: boolean;
  onOpenArtifact: (relPath: string) => void;
}

const COUNT_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['hypotheses_this_iter', 'hypotheses'],
  ['findings_this_iter', 'findings'],
  ['literature_this_iter', 'literature'],
  ['actions_this_iter', 'actions'],
  ['visualizations_this_iter', 'plots'],
];

/** Renders one iteration's agent briefing, plots, optional collapsible suggestions appendix, and response bubble. */
export function IterationTurnCard({
  jobId,
  turn,
  isCurrentPaused,
  canShowSuggestionsAppendix,
  onOpenArtifact,
}: IterationTurnCardProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);

  const {
    text: summaryMd,
    loading: summaryLoading,
    error: summaryError,
  } = useArtifact(jobId, turn.summaryArtifactPath, { mode: 'text' });

  const unembeddedPlots = useMemo(() => {
    if (!summaryMd) return turn.visualizations;
    return turn.visualizations.filter((v) => !summaryMd.includes(v.path));
  }, [summaryMd, turn.visualizations]);

  const countEntries = useMemo(() => {
    if (!turn.counts) return [];
    return COUNT_LABELS.filter(([key]) => typeof turn.counts?.[key] === 'number').map(
      ([key, label]) => ({ label, value: turn.counts![key] }),
    );
  }, [turn.counts]);

  const timestamp = turn.awaitingEvent?.ts || turn.knowledgeSummary?.created_at;
  // Hide appendix toggle completely while user selection is active; show only after response is sent.
  const showAppendixControl =
    !isCurrentPaused && canShowSuggestionsAppendix && turn.suggestedNextSteps.length > 0;

  return (
    <div className="stack gap-md">
      <div
        className={`card card-pad stack ${isCurrentPaused ? 'coinv-turn-active' : ''}`}
        style={{ gap: 12 }}
      >
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div className="stack gap-xs" style={{ flex: 1 }}>
            <div className="row gap-xs">
              <span className={`badge ${isCurrentPaused ? 'badge-warn' : 'badge-info'}`}>
                Iteration {turn.iteration}
              </span>
              {turn.stage && (
                <span className="badge badge-neutral">
                  <Sparkles size={11} /> iteration_summary
                </span>
              )}
              {turn.modeUsed && <span className="badge badge-neutral">{turn.modeUsed}</span>}
              {turn.fallbackUsed && <span className="badge badge-warn">fallback</span>}
              {turn.model && <span className="badge badge-neutral">{turn.model}</span>}
              {turn.readyToConclude !== null && (
                <span
                  className={`badge ${turn.readyToConclude ? 'badge-success' : 'badge-warn'}`}
                >
                  {turn.readyToConclude ? (
                    <>
                      <CheckCircle2 size={11} /> Ready to conclude
                    </>
                  ) : (
                    'More investigation suggested'
                  )}
                </span>
              )}
              {turn.completionConfidence && (
                <span className={`badge badge-${confidenceTone(turn.completionConfidence)}`}>
                  confidence: {turn.completionConfidence}
                </span>
              )}
            </div>
            {turn.headline && (
              <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.01em' }}>
                {turn.headline}
              </div>
            )}
          </div>

          <div className="row gap-xs" style={{ flexShrink: 0 }}>
            {turn.summaryArtifactPath && (
              <button
                type="button"
                className="btn btn-ghost btn-sm mono"
                onClick={() => onOpenArtifact(turn.summaryArtifactPath!)}
                title="Open summary.md in Artifact Explorer"
              >
                <FileText size={12} />
                summary.md
                <ExternalLink size={11} />
              </button>
            )}
            {timestamp && (
              <span className="text-xs subtle mono" title={formatTimestamp(timestamp)}>
                {formatTimeOnly(timestamp)}
              </span>
            )}
          </div>
        </div>

        {countEntries.length > 0 && (
          <div className="row gap-xs">
            {countEntries.map((c) => (
              <span key={c.label} className="badge badge-neutral">
                {c.value} {c.label}
              </span>
            ))}
          </div>
        )}

        {/* Rendered summary.md artifact (preferred) or knowledge summary fallback */}
        {summaryLoading ? (
          <div className="text-xs muted">Loading {turn.summaryArtifactPath}…</div>
        ) : summaryMd ? (
          <MarkdownView content={summaryMd} jobId={jobId} />
        ) : (
          <div className="stack gap-md">
            {summaryError && (
              <div className="text-xs" style={{ color: 'var(--warn-ink)' }}>
                Could not fetch {turn.summaryArtifactPath} ({summaryError}); showing fallback
                summary.
              </div>
            )}
            {turn.knowledgeSummary?.summary ? (
              <MarkdownView content={turn.knowledgeSummary.summary} jobId={jobId} />
            ) : turn.awaitingEvent?.data.summary ? (
              <div className="text-sm">{turn.awaitingEvent.data.summary}</div>
            ) : (
              <div className="text-xs muted">
                Iteration {turn.iteration} completed without a written summary briefing.
              </div>
            )}

            {turn.completionReason && (
              <div className="card" style={{ padding: '10px 12px', background: 'var(--bg)' }}>
                <div className="section-label" style={{ marginBottom: 4 }}>
                  Completion Readiness Rationale
                </div>
                <div className="text-xs">{turn.completionReason}</div>
              </div>
            )}
          </div>
        )}

        {/* Inline previews for plots not already embedded in summary.md */}
        {unembeddedPlots.length > 0 && (
          <div className="stack gap-sm">
            <div className="section-label mb-0">
              Iteration Visualizations ({unembeddedPlots.length})
            </div>
            <div className="grid-2">
              {unembeddedPlots.map((viz) => (
                <InlinePlotCard
                  key={viz.path}
                  jobId={jobId}
                  path={viz.path}
                  title={viz.title}
                  onOpenArtifact={onOpenArtifact}
                />
              ))}
            </div>
          </div>
        )}

        {/* Artifact links for plots embedded inside summary.md */}
        {summaryMd && turn.visualizations.length > 0 && (
          <div className="row gap-xs divider-top" style={{ paddingTop: 10 }}>
            <span className="text-xs subtle">Plots:</span>
            {turn.visualizations.map((viz) => (
              <button
                key={viz.path}
                type="button"
                className="btn btn-ghost btn-sm mono"
                style={{ height: 22, fontSize: 11, padding: '0 6px' }}
                onClick={() => onOpenArtifact(viz.path)}
              >
                {viz.path} <ExternalLink size={11} />
              </button>
            ))}
          </div>
        )}

        {/* Collapsible gray appendix — hidden by default and hidden entirely while user selection is active */}
        {showAppendixControl && (
          <div className="divider-top" style={{ paddingTop: 10 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0 }}
              onClick={() => setShowSuggestions((v) => !v)}
              aria-expanded={showSuggestions}
            >
              {showSuggestions ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Suggested next steps</span>
              <span className="tab-count">{turn.suggestedNextSteps.length}</span>
            </button>

            {showSuggestions && (
              <ul
                className="text-xs muted"
                style={{ margin: '6px 0 0', paddingLeft: 18 }}
              >
                {turn.suggestedNextSteps.map((step, idx) => (
                  <li key={idx} style={{ marginBottom: 3 }}>
                    {step}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <FeedbackBubble
        iteration={turn.iteration}
        feedbackEntries={turn.feedbackEntries}
        receivedEvent={turn.receivedEvent}
      />
    </div>
  );
}
