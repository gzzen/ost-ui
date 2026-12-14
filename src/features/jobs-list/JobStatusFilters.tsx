/**
 * Status filter pill bar for the Jobs List page (M2.1).
 */

/** Filter options mapped directly to backend `GET /api/v1/jobs?status=` query values. */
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

export interface JobStatusFiltersProps {
  /** Currently active backend status filter (`''` means all statuses). */
  value: string;
  /** Called when the user clicks a filter pill. */
  onChange: (nextStatus: string) => void;
}

/** Toolbar rendering horizontal status filter pills. */
export function JobStatusFilters({ value, onChange }: JobStatusFiltersProps) {
  return (
    <div className="toolbar" style={{ marginBottom: 4 }}>
      <div className="pill-group" role="group" aria-label="Filter jobs by status">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={`pill ${value === f.value ? 'active' : ''}`}
            onClick={() => onChange(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}
