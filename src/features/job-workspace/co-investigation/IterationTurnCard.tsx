/**
 * Single iteration briefing card in the Co-Investigation Thread (M3.1).
 *
 * Renders the structured `body_markdown` directly from `iteration_summary` stage
 * metadata / `awaiting_feedback` SSE payloads (with an on-demand `summary.json`
 * artifact fallback when metadata is not yet present), renders inline plots via
 * `InlinePlotCard`, and pairs the agent briefing with the scientist's
 * `FeedbackBubble`.
 *
 * Suggested Next Steps appendix policy:
 * - While user selection (`FeedbackComposer`) is active on this turn, the gray
 *   appendix and its toggle are completely hidden to avoid duplicating the
 *   composer's clickable suggestion chips.
 * - After a response has been sent (or once the job is terminal), a collapsed-by-
 *   default toggle button reveals the gray bullet list on demand.
 */
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, FileText } from 'lucide-react';
import type { IterationSummaryMetadata } from '@/api/types/pipeline';
import { MarkdownView } from '@/components/MarkdownView';
import { useArtifact } from '@/hooks/useArtifact';
import { formatTimeOnly, formatTimestamp } from '@/utils/format';
import type { TurnData } from './buildTurns';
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

  // Only fetch `summary.json` if structured `body_markdown` wasn't already supplied inline.
  const fallbackJsonPath = turn.bodyMarkdown ? null : turn.summaryJsonArtifactPath;
  const {
    text: summaryJsonText,
    loading: summaryJsonLoading,
    error: summaryJsonError,
  } = useArtifact(jobId, fallbackJsonPath, { mode: 'text' });

  const parsedSummaryJson = useMemo<Partial<IterationSummaryMetadata> | null>(() => {
    if (!summaryJsonText) return null;
    try {
      const parsed: unknown = JSON.parse(summaryJsonText);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Partial<IterationSummaryMetadata>)
        : null;
    } catch {
      return null;
    }
  }, [summaryJsonText]);

  const resolvedBodyMarkdown = useMemo(() => {
    if (turn.bodyMarkdown) return turn.bodyMarkdown;
    if (
      typeof parsedSummaryJson?.body_markdown === 'string' &&
      parsedSummaryJson.body_markdown.trim()
    ) {
      return parsedSummaryJson.body_markdown.trim();
    }
    return null;
  }, [turn.bodyMarkdown, parsedSummaryJson]);

  // Split visualizations into those already embedded in `body_markdown` vs. those needing cards.
  const { unembeddedPlots, embeddedPlots } = useMemo(() => {
    if (!resolvedBodyMarkdown) {
      return { unembeddedPlots: turn.visualizations, embeddedPlots: [] };
    }
    const unembedded: typeof turn.visualizations = [];
    const embedded: typeof turn.visualizations = [];
    for (const v of turn.visualizations) {
      if (resolvedBodyMarkdown.includes(v.path)) {
        embedded.push(v);
      } else {
        unembedded.push(v);
      }
    }
    return { unembeddedPlots: unembedded, embeddedPlots: embedded };
  }, [resolvedBodyMarkdown, turn.visualizations]);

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
          <div className="stack" style={{ gap: 3, flex: 1 }}>
            <div className="section-label mb-0">Iteration {turn.iteration}</div>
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

        {/* Structured `body_markdown` from metadata/SSE/summary.json, or legacy knowledge fallback */}
        {summaryJsonLoading ? (
          <div className="text-xs muted">Loading {fallbackJsonPath}…</div>
        ) : resolvedBodyMarkdown ? (
          <MarkdownView content={resolvedBodyMarkdown} jobId={jobId} />
        ) : (
          <div className="stack gap-md">
            {summaryJsonError && (
              <div className="text-xs" style={{ color: 'var(--warn-ink)' }}>
                Could not fetch {fallbackJsonPath} ({summaryJsonError}); showing fallback summary.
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
          </div>
        )}

        {/* Inline previews for plots not already embedded in `body_markdown` */}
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

        {/* Quick artifact links for plots embedded directly inside `body_markdown` */}
        {embeddedPlots.length > 0 && (
          <div className="row gap-xs divider-top" style={{ paddingTop: 10 }}>
            <span className="text-xs subtle">Plots:</span>
            {embeddedPlots.map((viz) => (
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
