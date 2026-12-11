/**
 * Top action toolbar for a single job workspace (M2.3).
 *
 * Renders the Back-to-Jobs link on the left and job actions (visibility toggle,
 * cancel, report download, artifacts ZIP download, refresh) on the right.
 */
import { Archive, ArrowLeft, FileDown, Globe, Lock, RefreshCw, Square } from 'lucide-react';
import type { JobDetailResponse } from '../../api/types/jobs';
import type { JobActionKind } from '../../hooks/useJobWorkspace';
import { isActiveStatus } from '../../utils/status';

export interface JobHeaderBarProps {
  job: JobDetailResponse;
  actionBusy: JobActionKind | null;
  onBack: () => void;
  onToggleVisibility: () => void;
  onCancel: () => void;
  onDownloadReport: () => void;
  onDownloadZip: () => void;
  onRefresh: () => void;
}

/** Workspace header row with navigation back to Jobs and owner/download actions. */
export function JobHeaderBar({
  job,
  actionBusy,
  onBack,
  onToggleVisibility,
  onCancel,
  onDownloadReport,
  onDownloadZip,
  onRefresh,
}: JobHeaderBarProps) {
  return (
    <div className="row-between">
      <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
        <ArrowLeft size={14} /> Back to Jobs
      </button>

      <div className="row" style={{ gap: 6 }}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onToggleVisibility}
          disabled={actionBusy !== null}
          title="Toggle public/private visibility (owner only)"
        >
          {job.is_public ? <Globe size={13} /> : <Lock size={13} />}
          {job.is_public ? 'Public' : 'Private'}
        </button>

        {isActiveStatus(job.status) && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={onCancel}
            disabled={actionBusy !== null}
          >
            <Square size={12} />
            {actionBusy === 'cancel' ? 'Cancelling…' : 'Cancel Job'}
          </button>
        )}

        {job.status === 'completed' && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onDownloadReport}
            disabled={actionBusy !== null}
          >
            <FileDown size={13} />
            {actionBusy === 'report' ? 'Downloading…' : 'Report'}
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm"
          onClick={onDownloadZip}
          disabled={actionBusy !== null}
        >
          <Archive size={13} />
          {actionBusy === 'zip' ? 'Packing…' : 'Artifacts ZIP'}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onRefresh}
          title="Refresh job, knowledge state, and stages"
        >
          <RefreshCw size={13} />
        </button>
      </div>
    </div>
  );
}
