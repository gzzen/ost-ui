/**
 * Registry of Level 3–4 tabs mounted inside `JobDetailView` (M2.3).
 *
 * Centralizes tab registration in one small module so opting in or dropping a
 * job workspace panel (M3.1 Co-Investigation, M3.2 Discovery, M4.1–M4.5) never
 * requires modifying `App.tsx` or `JobDetailView.tsx`.
 */
import { isActiveStatus } from '@/utils/status';
import { createActionsSectionSlot } from './activity';
import { CoInvestigationPanel } from './co-investigation';
import { DiscoveryPanel, type DiscoverySectionId, type DiscoverySectionSlot } from './discovery';
import type { JobWorkspaceTabContext } from './JobDetailView';
import type { JobTabDefinition } from './JobTabHost';
import { extractReviewStages, ReviewsPanel, summarizeReviews } from './review';

/** Mounted Discovery sub-views (M3.2a–M3.2f) plugged into `DiscoveryPanel`. */
const DISCOVERY_SECTIONS_SLOTS: Partial<Record<DiscoverySectionId, DiscoverySectionSlot>> = {
  actions: createActionsSectionSlot(),
};

/** Builds the ordered list of workspace tabs currently opted into the app. */
export function buildJobTabs({
  workspace,
  openArtifactInExplorer,
}: JobWorkspaceTabContext): JobTabDefinition[] {
  const { job, stages, knowledge, eventStream } = workspace;
  if (!job) return [];

  const tabs: JobTabDefinition[] = [];

  const showCoInvestigateTab =
    job.investigation_mode === 'coinvestigate' ||
    job.status === 'awaiting_feedback' ||
    workspace.iterSummaryStages.length > 0 ||
    (knowledge?.feedback_history.length ?? 0) > 0 ||
    workspace.latestAwaitingEvent != null;

  if (showCoInvestigateTab) {
    const turnCount = Math.max(
      workspace.iterSummaryStages.length,
      knowledge?.feedback_history.length ?? 0,
      workspace.latestAwaitingEvent ? workspace.latestAwaitingEvent.data.iteration : 0,
    );

    tabs.push({
      id: 'coinvestigate',
      label: 'Co-Investigation',
      count: turnCount,
      dotTone: job.status === 'awaiting_feedback' ? 'warn' : undefined,
      render: () => (
        <CoInvestigationPanel
          job={job}
          stages={stages}
          knowledge={knowledge}
          events={eventStream.events}
          actionsSignal={workspace.actionsSignal}
          liveAgentStatus={workspace.liveAgentStatus}
          onFeedbackSubmitted={workspace.handleFeedbackSubmitted}
          onOpenArtifact={openArtifactInExplorer}
        />
      ),
    });
  }

  const discoveryCount = knowledge
    ? knowledge.hypotheses.length +
      knowledge.findings.length +
      knowledge.visualizations.length
    : 0;

  tabs.push({
    id: 'discovery',
    label: 'Discovery',
    count: discoveryCount,
    dotTone: eventStream.streamState === 'streaming' ? 'ok' : undefined,
    render: () => (
      <DiscoveryPanel
        jobId={job.id}
        knowledge={knowledge}
        knowledgeLoading={workspace.knowledgeLoading}
        knowledgeError={workspace.knowledgeError}
        iterationSummaryStages={workspace.iterSummaryStages}
        events={eventStream.events}
        streamState={eventStream.streamState}
        lastKnowledgeUpdate={eventStream.lastKnowledgeUpdate}
        actionsSignal={workspace.actionsSignal}
        isJobActive={isActiveStatus(job.status)}
        onRefreshKnowledge={workspace.refreshKnowledge}
        onPauseStream={eventStream.pause}
        onResumeStream={eventStream.resume}
        onOpenArtifact={openArtifactInExplorer}
        sections={DISCOVERY_SECTIONS_SLOTS}
      />
    ),
  });

  const reviewSummary = summarizeReviews(extractReviewStages(stages));

  tabs.push({
    id: 'reviews',
    label: 'Reviews',
    count: workspace.reviewStagesCount,
    dotTone: reviewSummary.hasNeedsRevision ? 'warn' : undefined,
    render: () => (
      <ReviewsPanel
        jobId={job.id}
        stages={stages}
        stagesError={workspace.stagesError}
        onOpenArtifact={openArtifactInExplorer}
      />
    ),
  });

  return tabs;
}
