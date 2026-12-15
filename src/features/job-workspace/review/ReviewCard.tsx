/**
 * Shared Review Stage card rendered both in the Co-Investigation timeline
 * (via `ThreadItemRenderer`) and inside the workspace `ReviewsPanel` tab (M4.1).
 *
 * Composes `ThreadCard` to present verdict, summary, targeted hypotheses,
 * major/minor issues, and lazily expandable stage artifacts (`StageArtifactPreview`).
 */
import { Clock, ExternalLink, FileText } from 'lucide-react';
import { VerdictBadge } from '@/components/ui';
import { formatDuration } from '@/utils/format';
import { ThreadCard, type ThreadCardTone } from '../co-investigation/ThreadCard';
import type { ParsedReviewStage } from './reviewModel';
import { StageArtifactPreview } from './StageArtifactPreview';
import './review.css';

export interface ReviewCardProps {
  jobId: string;
  review: ParsedReviewStage;
  onOpenArtifact: (relPath: string) => void;
}

/** Maps a stage verdict to its `ThreadCard` surface tone. */
function reviewCardTone(verdict: ParsedReviewStage['stage']['status']): ThreadCardTone {
  if (verdict === 'revise' || verdict === 'warn') return 'warn';
  return 'default';
}

/** Renders a single lifecycle/review stage card with issues and lazy artifact previews. */
export function ReviewCard({ jobId, review, onOpenArtifact }: ReviewCardProps) {
  const { stage, majorIssues, minorIssues, rubric, model, primaryReviewArtifact } = review;

  const kickerParts = [`Round ${stage.revision_round}`];
  if (stage.hook) kickerParts.push(stage.hook);
  if (stage.plugin_name) kickerParts.push(stage.plugin_name);

  const metaParts: string[] = [];
  if (rubric) metaParts.push(`rubric: ${rubric}`);
  if (model) metaParts.push(`model: ${model}`);

  const hasIssues = majorIssues.length > 0 || minorIssues.length > 0;
  const bothIssueGroups = majorIssues.length > 0 && minorIssues.length > 0;

  return (
    <ThreadCard
      tone={reviewCardTone(stage.status)}
      kicker={kickerParts.join(' · ')}
      headerActions={
        <>
          <VerdictBadge verdict={stage.status} />
          {stage.duration_ms != null && (
            <span className="row text-xs subtle mono" style={{ gap: 4 }}>
              <Clock size={12} />
              {formatDuration(stage.duration_ms)}
            </span>
          )}
          {primaryReviewArtifact && (
            <button
              type="button"
              className="btn btn-ghost btn-sm mono"
              onClick={() => onOpenArtifact(primaryReviewArtifact.path)}
              title="Open review artifact in Artifact Explorer"
            >
              <FileText size={12} />
              {primaryReviewArtifact.path.split('/').pop() || 'review.md'}
              <ExternalLink size={11} />
            </button>
          )}
        </>
      }
      footer={
        stage.artifacts.length > 0 ? (
          <div className="stack gap-xs">
            {stage.artifacts.map((art) => (
              <StageArtifactPreview
                key={art.path}
                jobId={jobId}
                artifact={art}
                onOpenArtifact={onOpenArtifact}
              />
            ))}
          </div>
        ) : undefined
      }
    >
      {stage.summary && (
        <div className="text-sm" style={{ whiteSpace: 'pre-wrap' }}>
          {stage.summary}
        </div>
      )}

      {stage.error && <div className="banner banner-error text-xs">{stage.error}</div>}

      {stage.target_hypotheses.length > 0 && (
        <div className="row gap-xs">
          <span className="text-xs muted">Target hypotheses:</span>
          {stage.target_hypotheses.map((h) => (
            <span key={h} className="badge badge-warn">
              {h}
            </span>
          ))}
        </div>
      )}

      {hasIssues && (
        <div className={bothIssueGroups ? 'grid-2' : 'stack gap-sm'}>
          {majorIssues.length > 0 && (
            <div className="review-issue-box">
              <div className="section-label" style={{ color: 'var(--danger-ink)' }}>
                Major Issues ({majorIssues.length})
              </div>
              <ul className="text-xs review-issue-list">
                {majorIssues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {minorIssues.length > 0 && (
            <div className="review-issue-box">
              <div className="section-label" style={{ color: 'var(--warn-ink)' }}>
                Minor Issues ({minorIssues.length})
              </div>
              <ul className="text-xs review-issue-list">
                {minorIssues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {metaParts.length > 0 && (
        <div className="text-xs subtle mono">{metaParts.join(' · ')}</div>
      )}
    </ThreadCard>
  );
}
