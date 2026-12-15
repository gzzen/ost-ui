/**
 * Workspace Reviews tab panel (M4.1).
 *
 * Groups non-iteration-summary lifecycle and review stages by revision round,
 * surfaces round filters, issue/verdict roll-ups, and archived report version
 * links, and reuses `ReviewCard` so Co-Investigation and the Reviews tab share
 * identical review rendering and artifact previews.
 */
import { useMemo, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import type { JobStagesResponse, StageVerdict } from '@/api/types/pipeline';
import { ErrorBanner, VerdictBadge } from '@/components/ui';
import { ReviewCard } from './ReviewCard';
import {
  extractReviewStages,
  groupReviewRounds,
  summarizeReviews,
} from './reviewModel';

export interface ReviewsPanelProps {
  jobId: string;
  stages: JobStagesResponse | null;
  stagesError: string | null;
  onOpenArtifact: (relPath: string) => void;
}

const VERDICT_DISPLAY_ORDER: readonly StageVerdict[] = [
  'pass',
  'revise',
  'warn',
  'error',
  'timed_out',
  'skipped',
];

/** Dedicated Reviews & Revision Rounds tab mounted inside `JobDetailView`. */
export function ReviewsPanel({
  jobId,
  stages,
  stagesError,
  onOpenArtifact,
}: ReviewsPanelProps) {
  const [selectedRound, setSelectedRound] = useState<number | null>(null);

  const reviewStages = useMemo(() => extractReviewStages(stages), [stages]);
  const rounds = useMemo(() => groupReviewRounds(stages), [stages]);
  const summary = useMemo(() => summarizeReviews(reviewStages), [reviewStages]);

  const visibleRounds = useMemo(
    () =>
      selectedRound === null
        ? rounds
        : rounds.filter((r) => r.revisionRound === selectedRound),
    [rounds, selectedRound],
  );

  if (stagesError) return <ErrorBanner message={stagesError} />;

  if (reviewStages.length === 0) {
    return (
      <div className="card empty-state">
        <div>No review stages recorded yet.</div>
        <p className="text-xs">
          Post-discovery review critiques, revision rounds, and approval gates will appear here as
          pipeline plugins execute.
        </p>
      </div>
    );
  }

  return (
    <div className="stack gap-lg">
      {/* Round filter & roll-up strip */}
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div className="row gap-sm">
          {rounds.length > 1 && (
            <div className="pill-group" role="group" aria-label="Filter by revision round">
              <button
                type="button"
                className={`pill ${selectedRound === null ? 'active' : ''}`}
                onClick={() => setSelectedRound(null)}
              >
                All Rounds ({rounds.length})
              </button>
              {rounds.map((r) => (
                <button
                  key={r.revisionRound}
                  type="button"
                  className={`pill ${selectedRound === r.revisionRound ? 'active' : ''}`}
                  onClick={() => setSelectedRound(r.revisionRound)}
                >
                  Round {r.revisionRound}
                </button>
              ))}
            </div>
          )}

          <div className="row gap-xs">
            <span className="text-xs muted">
              {summary.totalStages} {summary.totalStages === 1 ? 'review' : 'reviews'}
            </span>
            {VERDICT_DISPLAY_ORDER.filter((v) => (summary.verdictCounts[v] ?? 0) > 0).map(
              (verdict) => (
                <span key={verdict} className="row" style={{ gap: 4 }}>
                  <VerdictBadge verdict={verdict} />
                  {(summary.verdictCounts[verdict] ?? 0) > 1 && (
                    <span className="text-xs mono subtle">×{summary.verdictCounts[verdict]}</span>
                  )}
                </span>
              ),
            )}
            {summary.totalMajorIssues > 0 && (
              <span className="badge badge-danger">
                {summary.totalMajorIssues} major
              </span>
            )}
            {summary.totalMinorIssues > 0 && (
              <span className="badge badge-warn">
                {summary.totalMinorIssues} minor
              </span>
            )}
          </div>
        </div>

        {(stages?.report_versions?.length || stages?.live_report_path) && (
          <div className="row gap-xs">
            {(stages.report_versions ?? []).map((rv) => (
              <button
                key={rv.version}
                type="button"
                className="btn btn-ghost btn-sm mono"
                onClick={() => onOpenArtifact(rv.path)}
                title={`Open archived report v${rv.version}`}
              >
                <FileText size={12} />
                Report v{rv.version}
                <ExternalLink size={11} />
              </button>
            ))}
            {stages.live_report_path && (
              <button
                type="button"
                className="btn btn-ghost btn-sm mono"
                onClick={() => onOpenArtifact(stages.live_report_path!)}
                title="Open live report in Artifact Explorer"
              >
                <FileText size={12} />
                Live Report
                <ExternalLink size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Grouped revision rounds */}
      <div className="stack" style={{ gap: 20 }}>
        {visibleRounds.map((round) => (
          <section key={round.revisionRound} className="stack gap-md">
            <div className="row-between">
              <div className="row gap-sm">
                <h3 className="m-0 mono" style={{ fontSize: 13, fontWeight: 600 }}>
                  Revision Round {round.revisionRound}
                </h3>
                <span className="text-xs subtle">
                  {round.stages.length} {round.stages.length === 1 ? 'stage' : 'stages'}
                </span>
              </div>

              {round.reportVersion && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm mono"
                  onClick={() => onOpenArtifact(round.reportVersion!.path)}
                  title={`Open Report v${round.reportVersion.version}`}
                >
                  <FileText size={12} />
                  Report v{round.reportVersion.version}
                  <ExternalLink size={11} />
                </button>
              )}
            </div>

            <div className="stack gap-md">
              {round.stages.map((review, idx) => (
                <ReviewCard
                  key={`${round.revisionRound}-${review.stage.plugin_name}-${review.stage.hook ?? 'stage'}-${idx}`}
                  jobId={jobId}
                  review={review}
                  onOpenArtifact={onOpenArtifact}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
