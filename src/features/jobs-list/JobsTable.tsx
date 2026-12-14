/**
 * Jobs data table with loading and empty states (M2.1).
 */
// import { Globe, Lock } from 'lucide-react';
import type { JobResponse } from '@/api/types/jobs';
import { StatusBadge } from '@/components/ui';
import { formatRelativeTime /* , shortId */ } from '@/utils/format';

export interface JobsTableProps {
  jobs: JobResponse[];
  loading: boolean;
  /** Active status filter value, used to tailor the empty-state copy. */
  statusFilter: string;
  /** Called when a job row is clicked. */
  onSelectJob: (jobId: string) => void;
}

/** Card-framed table displaying job summaries, status badges, progress, visibility, and timestamps. */
export function JobsTable({ jobs, loading, statusFilter, onSelectJob }: JobsTableProps) {
  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      {loading && jobs.length === 0 ? (
        <div className="empty-state">Loading jobs…</div>
      ) : jobs.length === 0 ? (
        <div className="empty-state">
          <div>No jobs found{statusFilter ? ` with status "${statusFilter}"` : ''}.</div>
          <p>Start a new scientific investigation or open a shared job by UUID above.</p>
        </div>
      ) : (
        <table className="list-table">
          <thead>
            <tr>
              <th>Investigation</th>
              <th>Status</th>
              <th>Iterations</th>
              {/* <th>Visibility</th> */}
              <th>Updated</th>
              {/* <th>ID</th> */}
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr
                key={job.id}
                className="list-row-clickable"
                onClick={() => onSelectJob(job.id)}
              >
                <td style={{ maxWidth: 440 }}>
                  <div style={{ fontWeight: 500, color: 'var(--ink)' }}>
                    {job.short_title || job.research_question}
                  </div>
                  {job.short_title && (
                    <div
                      className="text-xs muted"
                      style={{
                        marginTop: 2,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {job.research_question}
                    </div>
                  )}
                </td>
                <td>
                  <StatusBadge status={job.status} />
                </td>
                <td className="mono text-xs muted">
                  {job.current_iteration} / {job.max_iterations}
                </td>
                {/* <td>
                  <span className="row text-xs muted" style={{ gap: 5 }}>
                    {job.is_public ? <Globe size={12} /> : <Lock size={12} />}
                    {job.is_public ? 'Public' : 'Private'}
                  </span>
                </td> */}
                <td className="text-xs muted" title={job.updated_at}>
                  {formatRelativeTime(job.updated_at)}
                </td>
                {/* <td className="mono text-xs subtle">{shortId(job.id)}</td> */}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
