/**
 * Offset pagination footer for the Jobs List page (M2.1).
 */

export interface JobsPaginationProps {
  /** Zero-based offset of the current page. */
  offset: number;
  pageSize: number;
  /** Number of items currently rendered on this page. */
  count: number;
  /** Total matching jobs reported by the backend. */
  total: number;
  loading: boolean;
  onPageChange: (nextOffset: number) => void;
}

/** Renders the current item range and Previous/Next controls; hidden when all items fit on one page. */
export function JobsPagination({
  offset,
  pageSize,
  count,
  total,
  loading,
  onPageChange,
}: JobsPaginationProps) {
  if (total <= pageSize) return null;

  return (
    <div className="row-between text-xs muted">
      <span>
        Showing {offset + 1}–{Math.min(offset + count, total)} of {total}
      </span>
      <div className="row" style={{ gap: 6 }}>
        <button
          type="button"
          className="btn btn-sm"
          disabled={offset === 0 || loading}
          onClick={() => onPageChange(Math.max(0, offset - pageSize))}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={offset + pageSize >= total || loading}
          onClick={() => onPageChange(offset + pageSize)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
