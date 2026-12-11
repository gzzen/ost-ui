/**
 * Job metadata, status banners, and iteration progress summary card (M2.3).
 */
import type { JobDetailResponse } from '../../api/types/jobs';
import type { JobStagesResponse } from '../../api/types/pipeline';
import { formatTimestamp } from '../../utils/format';
import { isActiveStatus } from '../../utils/status';
import { CopyButton, StatusBadge } from '../ui';

export interface JobSummaryCardProps {
  job: JobDetailResponse;
  stages: JobStagesResponse | null;
  liveAgentStatus: string | null;
  iterSummaryCount: number;
  reviewStagesCount: number;
}

/** Primary overview card showing job status, title/question, iteration progress, and metadata. */
export function JobSummaryCard({
  job,
  stages,
  liveAgentStatus,
  iterSummaryCount,
  reviewStagesCount,
}: JobSummaryCardProps) {
  const pct =
    job.max_iterations > 0
      ? Math.min(100, Math.round((job.current_iteration / job.max_iterations) * 100))
      : 0;

  return (
    <div className="card card-pad stack">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <StatusBadge status={job.status} />
            {liveAgentStatus && isActiveStatus(job.status) && (
              <span className="badge badge-info">{liveAgentStatus}</span>
            )}
            <span className="mono text-xs subtle">{job.id}</span>
            <CopyButton text={job.id} />
          </div>

          <h1 className="page-title">{job.short_title || job.research_question}</h1>
          {job.short_title && (
            <p className="page-subtitle" style={{ color: 'var(--ink)', marginTop: 6 }}>
              {job.research_question}
            </p>
          )}
          {job.description && (
            <p className="text-sm muted" style={{ margin: '6px 0 0' }}>
              {job.description}
            </p>
          )}
        </div>

        <div style={{ width: 170 }}>
          <div className="row-between text-xs muted" style={{ marginBottom: 5 }}>
            <span>Iteration</span>
            <span className="mono">
              {job.current_iteration} / {job.max_iterations}
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {job.error_message && <div className="banner banner-error">{job.error_message}</div>}
      {job.queue_reason && <div className="banner banner-warn">Queue: {job.queue_reason}</div>}
      {job.stop_note && <div className="banner">Stop note: {job.stop_note}</div>}

      {job.result_summary && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div className="section-label">Result Summary</div>
          <div className="text-sm" style={{ whiteSpace: 'pre-wrap' }}>
            {job.result_summary}
          </div>
        </div>
      )}

      <div className="kv-grid" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <div>
          <div className="kv-label">Mode</div>
          <div className="kv-value mono text-xs">{job.investigation_mode || 'autonomous'}</div>
        </div>
        <div>
          <div className="kv-label">Created</div>
          <div className="kv-value text-xs">{formatTimestamp(job.created_at)}</div>
        </div>
        <div>
          <div className="kv-label">Updated</div>
          <div className="kv-value text-xs">{formatTimestamp(job.updated_at)}</div>
        </div>
        {job.pdb_code && (
          <div>
            <div className="kv-label">PDB Code</div>
            <div className="kv-value mono text-xs">{job.pdb_code}</div>
          </div>
        )}
        {job.space_group && (
          <div>
            <div className="kv-label">Space Group</div>
            <div className="kv-value mono text-xs">{job.space_group}</div>
          </div>
        )}
        {stages && (
          <div>
            <div className="kv-label">Pipeline Stages</div>
            <div className="kv-value mono text-xs">
              {iterSummaryCount > 0 && `${iterSummaryCount} iter summaries · `}
              {reviewStagesCount > 0
                ? `${reviewStagesCount} review stages · `
                : iterSummaryCount === 0
                  ? `${stages.rounds.length} rounds · `
                  : ''}
              {stages.report_versions.length} report versions
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
