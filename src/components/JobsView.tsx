/**
 * Top-level Jobs List page (M2.1).
 *
 * Displays the authenticated user's investigations in a paginated, status-filtered
 * table with a jump-by-UUID input for opening shared/public jobs directly.
 * Decoupled from `CreateJobModal` (M2.2) via an optional `onRequestCreate` prop
 * so job creation can be opted in independently.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Globe, Lock, Plus, RefreshCw, Search } from 'lucide-react';
import type { JobResponse } from '../api/types/jobs';
import { useApp } from '../context/AppContext';
import { formatRelativeTime, shortId } from '../utils/format';
import { ErrorBanner, StatusBadge } from './ui';

/** Status filter pills mapped directly to backend `GET /api/v1/jobs?status=` values. */
const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'running', label: 'Running' },
  { value: 'pending', label: 'Pending' },
  { value: 'queued', label: 'Queued' },
  { value: 'awaiting_feedback', label: 'Feedback' },
  { value: 'generating_report', label: 'Report' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

const PAGE_SIZE = 25;

export interface JobsViewProps {
  /** Called when the user selects a job row or submits a UUID in the jump input. */
  onSelectJob: (jobId: string) => void;
  /** Optional trigger for opening the job creation form (M2.2); hides the button when omitted. */
  onRequestCreate?: () => void;
  /** Increment to force a list refresh from a parent container (e.g. after creation). */
  refreshKey?: number;
}

/** Paginated, filterable table of OpenScientist investigation jobs. */
export function JobsView({ onSelectJob, onRequestCreate, refreshKey = 0 }: JobsViewProps) {
  const { client } = useApp();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jumpId, setJumpId] = useState('');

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

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpId.trim();
    if (cleaned) {
      onSelectJob(cleaned);
    }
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
          <form onSubmit={handleJump} className="row" style={{ gap: 6 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={13}
                className="subtle"
                style={{ position: 'absolute', left: 9, pointerEvents: 'none' }}
              />
              <input
                type="text"
                className="input input-sm mono"
                style={{ paddingLeft: 28, width: 210 }}
                placeholder="Open job by ID (shared/public)"
                value={jumpId}
                onChange={(e) => setJumpId(e.target.value)}
              />
            </div>
            {jumpId.trim() && (
              <button type="submit" className="btn btn-sm">
                Open <ArrowUpRight size={13} />
              </button>
            )}
          </form>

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

      <div className="toolbar" style={{ marginBottom: 4 }}>
        <div className="pill-group" role="group" aria-label="Filter jobs by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`pill ${statusFilter === f.value ? 'active' : ''}`}
              onClick={() => {
                setStatusFilter(f.value);
                setOffset(0);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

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
                <th>Visibility</th>
                <th>Updated</th>
                <th>ID</th>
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
                  <td>
                    <span className="row text-xs muted" style={{ gap: 5 }}>
                      {job.is_public ? <Globe size={12} /> : <Lock size={12} />}
                      {job.is_public ? 'Public' : 'Private'}
                    </span>
                  </td>
                  <td className="text-xs muted" title={job.updated_at}>
                    {formatRelativeTime(job.updated_at)}
                  </td>
                  <td className="mono text-xs subtle">{shortId(job.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="row-between text-xs muted">
          <span>
            Showing {offset + 1}–{Math.min(offset + jobs.length, total)} of {total}
          </span>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={offset === 0 || loading}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={offset + PAGE_SIZE >= total || loading}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
