/**
 * Completion readiness assessment card in the Co-Investigation timeline (M3.1).
 *
 * Groups `ready_to_conclude`, `completion_confidence`, and `completion_reason`
 * beneath the active iteration's briefing card to inform the scientist's
 * Continue vs. Finish decision. Once Continue / Finish is submitted, the
 * standalone card hides and this summary attaches as a collapsed appendix on
 * `IterationTurnCard` using the shared `CompletionReadinessBadges`.
 */
import { CheckCircle2 } from 'lucide-react';
import { confidenceTone } from './buildTurns';
import { ThreadCard } from './ThreadCard';

export interface CompletionReadinessBadgesProps {
  readyToConclude: boolean | null;
  completionConfidence: string | null;
}

/** Shared verdict + confidence badges used in both the standalone card and collapsed turn appendix. */
export function CompletionReadinessBadges({
  readyToConclude,
  completionConfidence,
}: CompletionReadinessBadgesProps) {
  if (readyToConclude === null && !completionConfidence) return null;

  return (
    <div className="row gap-xs">
      {readyToConclude !== null && (
        <span className={`badge ${readyToConclude ? 'badge-success' : 'badge-warn'}`}>
          {readyToConclude ? (
            <>
              <CheckCircle2 size={11} /> Ready to conclude
            </>
          ) : (
            'More investigation suggested'
          )}
        </span>
      )}
      {completionConfidence && (
        <span className={`badge badge-${confidenceTone(completionConfidence)}`}>
          confidence: {completionConfidence}
        </span>
      )}
    </div>
  );
}

export interface CompletionReadinessCardProps {
  readyToConclude: boolean | null;
  completionConfidence: string | null;
  completionReason: string;
}

/** Displays the agent's completion readiness verdict, confidence, and rationale. */
export function CompletionReadinessCard({
  readyToConclude,
  completionConfidence,
  completionReason,
}: CompletionReadinessCardProps) {
  const hasContent =
    readyToConclude !== null || Boolean(completionConfidence) || Boolean(completionReason);
  if (!hasContent) return null;

  return (
    <ThreadCard
      tone="subtle"
      compact
      kicker="Completion Readiness"
      headerActions={
        <CompletionReadinessBadges
          readyToConclude={readyToConclude}
          completionConfidence={completionConfidence}
        />
      }
    >
      {completionReason && (
        <div className="text-sm" style={{ whiteSpace: 'pre-wrap' }}>
          {completionReason}
        </div>
      )}
    </ThreadCard>
  );
}
