/**
 * Single iteration briefing card in the Co-Investigation timeline (M3.1).
 *
 * Composes `ThreadCard` to render structured `body_markdown` directly from
 * `iteration_summary` stage metadata / `awaiting_feedback` SSE payloads (with
 * an on-demand `summary.json` artifact fallback when metadata is not yet
 * present) and inline unembedded plots via `InlinePlotCard`.
 *
 * Collapsible appendices policy (Completion Readiness & Suggested Next Steps):
 * - While user selection (`CompletionReadinessCard` + `FeedbackComposer`) is
 *   active on this turn, both appendices and their toggles are hidden to avoid
 *   duplicating the live readiness card and clickable suggestion chips.
 * - After a response has been sent (or once the job is terminal), collapsed-by-
 *   default toggle buttons attach both sections to this card's footer.
 */
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, FileText } from 'lucide-react';
import type { IterationSummaryMetadata } from '@/api/types/pipeline';
import { MarkdownView } from '@/components/MarkdownView';
import { useArtifact } from '@/hooks/useArtifact';
import type { TurnData } from './buildTurns';
import { CompletionReadinessBadges } from './CompletionReadinessCard';
import { InlinePlotCard } from './InlinePlotCard';
import { ThreadCard } from './ThreadCard';

export interface IterationTurnCardProps {
  jobId: string;
  turn: TurnData;
  /** True when the feedback composer is currently open and waiting for this turn. */
  isCurrentPaused: boolean;
  /** True once a response has been sent for this turn (or the job is terminal). */
  canShowAppendices: boolean;
  onOpenArtifact: (relPath: string) => void;
}

const COUNT_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['hypotheses_this_iter', 'hypotheses'],
  ['findings_this_iter', 'findings'],
  ['literature_this_iter', 'literature'],
  ['actions_this_iter', 'actions'],
  ['visualizations_this_iter', 'plots'],
];

/** Renders one iteration's agent briefing, plots, and optional collapsible suggestions appendix. */
export function IterationTurnCard({
  jobId,
  turn,
  isCurrentPaused,
  canShowAppendices,
  onOpenArtifact,
}: IterationTurnCardProps) {
  const [showReadiness, setShowReadiness] = useState(false);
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

  const timestamp = turn.awaitingEvent?.ts || turn.knowledgeSummary?.created_at || null;
  const hasReadiness =
    turn.readyToConclude !== null ||
    Boolean(turn.completionConfidence) ||
    Boolean(turn.completionReason);

  // Hide appendix toggles completely while user selection is active; show only after response is sent.
  const showReadinessAppendix = !isCurrentPaused && canShowAppendices && hasReadiness;
  const showSuggestionsAppendix =
    !isCurrentPaused && canShowAppendices && turn.suggestedNextSteps.length > 0;

  const headerActions = turn.summaryArtifactPath ? (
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
  ) : undefined;

  const footer =
    embeddedPlots.length > 0 || showReadinessAppendix || showSuggestionsAppendix ? (
      <div className="stack gap-sm">
        {/* Quick artifact links for plots embedded directly inside `body_markdown` */}
        {embeddedPlots.length > 0 && (
          <div className="row gap-xs">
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

        {/* Collapsible completion readiness appendix — attached once Continue / Finish is sent */}
        {showReadinessAppendix && (
          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0 }}
              onClick={() => setShowReadiness((v) => !v)}
              aria-expanded={showReadiness}
            >
              {showReadiness ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Completion readiness</span>
              {turn.readyToConclude !== null && (
                <span className="tab-count">
                  {turn.readyToConclude ? 'ready' : 'continue'}
                </span>
              )}
            </button>

            {showReadiness && (
              <div className="stack gap-xs" style={{ marginTop: 6, paddingLeft: 18 }}>
                <CompletionReadinessBadges
                  readyToConclude={turn.readyToConclude}
                  completionConfidence={turn.completionConfidence}
                />
                {turn.completionReason && (
                  <div className="text-xs muted" style={{ whiteSpace: 'pre-wrap' }}>
                    {turn.completionReason}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Collapsible gray appendix — hidden by default and hidden while user selection is active */}
        {showSuggestionsAppendix && (
          <div>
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
              <ul className="text-xs muted" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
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
    ) : undefined;

  return (
    <ThreadCard
      tone={isCurrentPaused ? 'active' : 'default'}
      kicker={`Iteration ${turn.iteration}`}
      title={turn.headline || undefined}
      headerActions={headerActions}
      timestamp={timestamp}
      footer={footer}
    >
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
    </ThreadCard>
  );
}
