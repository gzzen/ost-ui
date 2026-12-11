/**
 * Job Workspace Shell container (M2.3).
 *
 * Orchestrates shared job state via `useJobWorkspace(jobId)` and composes
 * `JobHeaderBar`, `JobSummaryCard`, `AwaitingFeedbackBanner`, and `JobTabHost`.
 * Level 3–4 panels plug in through `buildTabs` without modifying the shell's
 * data/SSE orchestration.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useJobWorkspace, type JobWorkspaceState } from '../../hooks/useJobWorkspace';
import { shortId } from '../../utils/format';
import { ErrorBanner } from '../ui';
import { AwaitingFeedbackBanner } from './AwaitingFeedbackBanner';
import { JobHeaderBar } from './JobHeaderBar';
import { JobSummaryCard } from './JobSummaryCard';
import { JobTabHost, type JobTabDefinition } from './JobTabHost';

/** Context passed to optional Level 3–4 tab builders registered with `JobDetailView`. */
export interface JobWorkspaceTabContext {
  workspace: JobWorkspaceState;
  selectedArtifactPath: string | null;
  openArtifactInExplorer: (relPath: string) => void;
}

export interface JobDetailViewProps {
  jobId: string;
  onBack: () => void;
  /** Optional builder supplying Level 3–4 panel tabs; defaults to an empty tab host. */
  buildTabs?: (ctx: JobWorkspaceTabContext) => JobTabDefinition[];
}

/** Top-level workspace view for inspecting and controlling a single investigation job. */
export function JobDetailView({ jobId, onBack, buildTabs }: JobDetailViewProps) {
  const workspace = useJobWorkspace(jobId);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [selectedArtifactPath, setSelectedArtifactPath] = useState<string | null>(null);

  // Reset tab & artifact selection when switching to a different job.
  useEffect(() => {
    setActiveTabId(null);
    setSelectedArtifactPath(null);
  }, [jobId]);

  const openArtifactInExplorer = (relPath: string) => {
    setSelectedArtifactPath(relPath);
    setActiveTabId('artifacts');
  };

  const tabs = useMemo(
    () =>
      buildTabs
        ? buildTabs({ workspace, selectedArtifactPath, openArtifactInExplorer })
        : [],
    [buildTabs, workspace, selectedArtifactPath],
  );

  // Default to the co-investigation tab if registered and the job is in co-investigate/awaiting_feedback mode.
  useEffect(() => {
    if (!workspace.job || activeTabId !== null || tabs.length === 0) return;
    const prefersCoInv =
      workspace.job.investigation_mode === 'coinvestigate' ||
      workspace.job.status === 'awaiting_feedback';
    if (prefersCoInv && tabs.some((t) => t.id === 'coinvestigate')) {
      setActiveTabId('coinvestigate');
    } else {
      setActiveTabId(tabs[0].id);
    }
  }, [workspace.job, activeTabId, tabs]);

  if (workspace.loading) {
    return (
      <div className="stack">
        <div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Jobs
          </button>
        </div>
        <div className="card empty-state">Loading job {shortId(jobId)}…</div>
      </div>
    );
  }

  if (!workspace.job) {
    return (
      <div className="stack">
        <div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Jobs
          </button>
        </div>
        <ErrorBanner message={workspace.error || 'Job not found.'} />
      </div>
    );
  }

  const { job } = workspace;
  const hasCoInvTab = tabs.some((t) => t.id === 'coinvestigate');

  return (
    <div className="stack">
      <JobHeaderBar
        job={job}
        actionBusy={workspace.actionBusy}
        onBack={onBack}
        onToggleVisibility={() => void workspace.handleToggleVisibility()}
        onCancel={() => void workspace.handleCancel()}
        onDownloadReport={() => void workspace.handleDownloadReport()}
        onDownloadZip={() => void workspace.handleDownloadZip()}
        onRefresh={() => void workspace.refreshAll()}
      />

      <ErrorBanner message={workspace.error} onDismiss={workspace.clearError} />

      <JobSummaryCard
        job={job}
        stages={workspace.stages}
        liveAgentStatus={workspace.liveAgentStatus}
        iterSummaryCount={workspace.iterSummaryStages.length}
        reviewStagesCount={workspace.reviewStagesCount}
      />

      {job.status === 'awaiting_feedback' && activeTabId !== 'coinvestigate' && (
        <AwaitingFeedbackBanner
          currentIteration={job.current_iteration}
          latestAwaitingEvent={workspace.latestAwaitingEvent}
          onReviewAndRespond={hasCoInvTab ? () => setActiveTabId('coinvestigate') : undefined}
        />
      )}

      <JobTabHost
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={setActiveTabId}
        streamState={workspace.eventStream.streamState}
        eventCount={workspace.eventStream.events.length}
        knowledge={workspace.knowledge}
      />
    </div>
  );
}
