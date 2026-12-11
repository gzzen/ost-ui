/**
 * Registry of Level 3–4 tabs mounted inside `JobDetailView` (M2.3).
 *
 * Centralizes tab registration in one small module so opting in or dropping a
 * job workspace panel (M3.1 Co-Investigation, M3.2 Discovery, M4.1–M4.5) never
 * requires modifying `App.tsx` or `JobDetailView.tsx`.
 */
import { isActiveStatus } from '../../utils/status';
import { DiscoveryPanel } from './discovery';
import type { JobWorkspaceTabContext } from './JobDetailView';
import type { JobTabDefinition } from './JobTabHost';

/** Builds the ordered list of workspace tabs currently opted into the app. */
export function buildJobTabs({
  workspace,
  openArtifactInExplorer,
}: JobWorkspaceTabContext): JobTabDefinition[] {
  const { job, knowledge, eventStream } = workspace;
  if (!job) return [];

  const discoveryCount = knowledge
    ? knowledge.hypotheses.length +
      knowledge.findings.length +
      knowledge.visualizations.length
    : 0;

  return [
    {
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
          streamState={eventStream.streamState}
          lastKnowledgeUpdate={eventStream.lastKnowledgeUpdate}
          actionsSignal={workspace.actionsSignal}
          isJobActive={isActiveStatus(job.status)}
          onRefreshKnowledge={workspace.refreshKnowledge}
          onPauseStream={eventStream.pause}
          onResumeStream={eventStream.resume}
          onOpenArtifact={openArtifactInExplorer}
        />
      ),
    },
  ];
}
