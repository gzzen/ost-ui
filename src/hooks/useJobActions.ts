/**
 * Owner mutation & artifact download actions for a single job workspace (M2.3).
 *
 * Extracted from `useJobWorkspace` so write/download actions (cancel, visibility
 * toggle, report download, artifacts ZIP download) stay decoupled from live read
 * and SSE stream state management.
 */
import { useCallback, useState } from 'react';
import type { JobDetailResponse } from '../api/types/jobs';
import { useApp } from '../context/AppContext';
import { shortId, triggerBlobDownload } from '../utils/format';

/** Identifies which header action button currently holds the mutation lock. */
export type JobActionKind = 'cancel' | 'visibility' | 'report' | 'zip';

export interface UseJobActionsOptions {
  jobId: string;
  job: JobDetailResponse | null;
  onError: (message: string | null) => void;
  onReloadJob: () => Promise<void>;
  onVisibilityUpdated: (isPublic: boolean) => void;
}

export interface JobActionsState {
  actionBusy: JobActionKind | null;
  handleCancel: () => Promise<void>;
  handleToggleVisibility: () => Promise<void>;
  handleDownloadReport: () => Promise<void>;
  handleDownloadZip: () => Promise<void>;
}

/** Provides serialized cancel, visibility-toggle, and report/ZIP download handlers for `jobId`. */
export function useJobActions({
  jobId,
  job,
  onError,
  onReloadJob,
  onVisibilityUpdated,
}: UseJobActionsOptions): JobActionsState {
  const { client } = useApp();
  const [actionBusy, setActionBusy] = useState<JobActionKind | null>(null);

  const handleCancel = useCallback(async () => {
    if (!window.confirm('Stop this job at the next iteration checkpoint?')) return;
    setActionBusy('cancel');
    onError(null);
    try {
      await client.cancelJob(jobId);
      await onReloadJob();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to cancel job');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId, onError, onReloadJob]);

  const handleToggleVisibility = useCallback(async () => {
    if (!job) return;
    setActionBusy('visibility');
    onError(null);
    try {
      const updated = await client.updateJobVisibility(jobId, !job.is_public);
      onVisibilityUpdated(updated.is_public);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update visibility');
    } finally {
      setActionBusy(null);
    }
  }, [client, job, jobId, onError, onVisibilityUpdated]);

  const handleDownloadReport = useCallback(async () => {
    setActionBusy('report');
    onError(null);
    try {
      const file = await client.downloadReport(jobId);
      const ext = file.contentType.includes('pdf') ? 'pdf' : 'md';
      triggerBlobDownload(file.blob, file.filename || `report_${shortId(jobId)}.${ext}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to download report');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId, onError]);

  const handleDownloadZip = useCallback(async () => {
    setActionBusy('zip');
    onError(null);
    try {
      const file = await client.downloadArtifactsZip(jobId);
      triggerBlobDownload(file.blob, file.filename || `artifacts_${shortId(jobId)}.zip`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to download artifacts');
    } finally {
      setActionBusy(null);
    }
  }, [client, jobId, onError]);

  return {
    actionBusy,
    handleCancel,
    handleToggleVisibility,
    handleDownloadReport,
    handleDownloadZip,
  };
}
