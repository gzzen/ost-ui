/**
 * Top-level Jobs List container (M2.1).
 *
 * Coordinates `GET /api/v1/jobs` pagination, status filtering, and refresh state,
 * delegating rendering to `JobJumpForm`, `JobStatusFilters`, `JobsTable`, and
 * `JobsPagination`. Decoupled from `CreateJobModal` (M2.2) via `onRequestCreate`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import type { JobResponse } from '../../api/types/jobs';
import { useApp } from '../../context/AppContext';
import { ErrorBanner } from '../ui';
import { JobJumpForm } from './JobJumpForm';
import { JobsPagination } from './JobsPagination';
import { JobsTable } from './JobsTable';
import { JobStatusFilters } from './JobStatusFilters';

const PAGE_SIZE = 25;

export interface JobsViewProps {
  /** Called when the user selects a job row or jumps directly to a UUID. */
  onSelectJob: (jobId: string) => void;
  /** Optional trigger for opening the job creation form (M2.2); hides the button when omitted. */
  onRequestCreate?: () => void;
  /** Increment to force a list refresh from a parent container (e.g. after job creation). */
  refreshKey?: number;
}

/** Paginated, filterable Jobs page orchestrator. */
export function JobsView({ onSelectJob, onRequestCreate, refreshKey = 0 }: JobsViewProps) {
  const { client } = useApp();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Monotonic request ID prevents out-of-order responses from overwriting newer filter/page state.
  const requestIdRef = useRef(0);

  const loadJobs = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await client.listJobs({
        status: statusFilter || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      if (reqId !== requestIdRef.current) return;
      setJobs(res.jobs);
      setTotal(res.total);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load jobs');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [client, statusFilter, offset]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs, refreshKey]);

  const handleStatusChange = (nextStatus: string) => {
    setStatusFilter(nextStatus);
    setOffset(0);
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Jobs</h1>
          <p className="page-subtitle">
            {total} owned {total === 1 ? 'investigation' : 'investigations'}
          </p>
        </div>

        <div className="row">
          <JobJumpForm onJump={onSelectJob} />

          <button
            type="button"
            className="btn"
            onClick={() => void loadJobs()}
            disabled={loading}
            title="Refresh jobs"
          >
            <RefreshCw size={13} />
            Refresh
          </button>

          {onRequestCreate && (
            <button type="button" className="btn btn-primary" onClick={onRequestCreate}>
              <Plus size={14} />
              New Job
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      <JobStatusFilters value={statusFilter} onChange={handleStatusChange} />

      <JobsTable
        jobs={jobs}
        loading={loading}
        statusFilter={statusFilter}
        onSelectJob={onSelectJob}
      />

      <JobsPagination
        offset={offset}
        pageSize={PAGE_SIZE}
        count={jobs.length}
        total={total}
        loading={loading}
        onPageChange={setOffset}
      />
    </div>
  );
}
