/**
 * Co-Investigation Thread & Human Feedback panel (M3.1).
 *
 * Renders the chronological timeline of `ThreadItem` cards via
 * `ThreadItemRenderer`, pins the interactive `FeedbackComposer` dock when the
 * job is paused in `awaiting_feedback`, manages the live feedback timeout
 * countdown, and shows a live working indicator between pauses.
 */
import { useEffect, useMemo, useState } from 'react';
import type { JobDetailResponse } from '@/api/types/jobs';
import type { JobKnowledgeResponse } from '@/api/types/knowledge';
import type {
  JobEvent,
  JobFeedbackResponse,
  JobStagesResponse,
} from '@/api/types/pipeline';
import { isActiveStatus } from '@/utils/status';
import { useActivitySource } from '../activity';
import {
  buildCoInvestigationTurns,
  parseCoInvestigationEvents,
} from './buildTurns';
import { FeedbackComposer } from './FeedbackComposer';
import { ThreadItemRenderer, type ThreadRenderContext } from './ThreadItemRenderer';
import { buildThreadItems } from './threadItems';

const ACTIVITY_OUTPUT_CHARS = 2000;

export interface CoInvestigationPanelProps {
  job: JobDetailResponse;
  stages: JobStagesResponse | null;
  knowledge: JobKnowledgeResponse | null;
  events: readonly JobEvent[];
  actionsSignal: number;
  liveAgentStatus: string | null;
  onFeedbackSubmitted: (res: JobFeedbackResponse) => void;
  onOpenArtifact: (relPath: string) => void;
}

/** Conversational turn thread and feedback composer for co-investigation jobs. */
export function CoInvestigationPanel({
  job,
  stages,
  knowledge,
  events,
  actionsSignal,
  liveAgentStatus,
  onFeedbackSubmitted,
  onOpenArtifact,
}: CoInvestigationPanelProps) {
  const [lastSubmission, setLastSubmission] = useState<JobFeedbackResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isAwaitingFeedback = job.status === 'awaiting_feedback';
  const isJobActive = isActiveStatus(job.status);
  const isRunningIteration = job.status === 'running';

  const parsedEvents = useMemo(() => parseCoInvestigationEvents(events), [events]);
  const { latestAwaiting } = parsedEvents;

  // Tick once per second while paused with a known feedback timeout.
  useEffect(() => {
    if (!isAwaitingFeedback || !latestAwaiting?.data.timeout_seconds) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isAwaitingFeedback, latestAwaiting?.data.timeout_seconds, latestAwaiting?.ts]);

  const activitySource = useActivitySource({
    jobId: job.id,
    iteration: null,
    events,
    actionCounts: knowledge?.action_counts,
    actionsSignal,
    isLive: isRunningIteration,
    outputChars: ACTIVITY_OUTPUT_CHARS,
    pageSize: 200,
    followLatest: true,
  });

  const turns = useMemo(
    () => buildCoInvestigationTurns(stages, knowledge, parsedEvents),
    [stages, knowledge, parsedEvents],
  );

  const threadItems = useMemo(
    () =>
      buildThreadItems({
        turns,
        stages,
        actions: activitySource.actions,
        events,
        actionCounts: knowledge?.action_counts,
        currentIteration: job.current_iteration,
        isRunningIteration,
      }),
    [
      turns,
      stages,
      activitySource.actions,
      events,
      knowledge?.action_counts,
      job.current_iteration,
      isRunningIteration,
    ],
  );

  const hasLiveActivityCard = useMemo(
    () => threadItems.some((item) => item.kind === 'activity' && item.isLive),
    [threadItems],
  );

  const pausedIteration = useMemo<number | null>(() => {
    if (!isAwaitingFeedback) return null;
    if (latestAwaiting) return latestAwaiting.data.iteration;
    if (turns.length > 0) return turns[turns.length - 1].iteration;
    return Math.max(1, job.current_iteration);
  }, [isAwaitingFeedback, latestAwaiting, turns, job.current_iteration]);

  const pausedTurn = useMemo(
    () => (pausedIteration != null ? turns.find((t) => t.iteration === pausedIteration) ?? null : null),
    [turns, pausedIteration],
  );

  const timeoutInfo = useMemo(() => {
    if (!isAwaitingFeedback || !latestAwaiting?.data.timeout_seconds) return null;
    const startedMs = new Date(latestAwaiting.ts).getTime();
    if (Number.isNaN(startedMs)) return null;
    const deadlineMs = startedMs + latestAwaiting.data.timeout_seconds * 1000;
    return {
      remainingSec: Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)),
      policy: latestAwaiting.data.on_feedback_timeout || 'continue',
    };
  }, [isAwaitingFeedback, latestAwaiting, nowMs]);

  const handleSubmitted = (res: JobFeedbackResponse) => {
    setLastSubmission(res);
    onFeedbackSubmitted(res);
  };

  const threadContext: ThreadRenderContext = {
    jobId: job.id,
    currentIteration: job.current_iteration,
    isAwaitingFeedback,
    isJobActive,
    pausedIteration,
    lastSubmittedIteration: lastSubmission?.iteration ?? null,
    liveAgentStatus,
    activityLoading: activitySource.loading,
    activityOutputChars: ACTIVITY_OUTPUT_CHARS,
    onOpenArtifact,
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      {lastSubmission && !isAwaitingFeedback && (
        <div className="banner banner-success">
          <span>
            {lastSubmission.action === 'continue'
              ? `Submitted guidance after iteration ${lastSubmission.iteration} — continuing discovery (max_iterations: ${lastSubmission.max_iterations}).`
              : `Submitted finish after iteration ${lastSubmission.iteration} — generating final report.`}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ height: 22, padding: '0 6px', color: 'inherit' }}
            onClick={() => setLastSubmission(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {threadItems.length === 0 ? (
        <div className="card empty-state">
          <div>
            {isJobActive
              ? 'Waiting for the first iteration briefing…'
              : 'No co-investigation turns recorded.'}
          </div>
          <p className="text-xs">
            When running in <span className="mono">coinvestigate</span> mode (especially with the{' '}
            <span className="mono">interactive</span> or{' '}
            <span className="mono">interactive_review</span> pipeline profile), each iteration
            briefing, generated plots, completion readiness assessment, and your feedback appear
            here turn by turn.
          </p>
        </div>
      ) : (
        <div className="stack thread-feed">
          {threadItems.map((item) => (
            <ThreadItemRenderer key={item.id} item={item} context={threadContext} />
          ))}
        </div>
      )}

      {isAwaitingFeedback && pausedIteration != null && (
        <FeedbackComposer
          jobId={job.id}
          pausedIteration={pausedIteration}
          maxIterations={job.max_iterations}
          suggestedNextSteps={pausedTurn?.suggestedNextSteps ?? []}
          recommendedFinish={pausedTurn?.readyToConclude === true}
          timeoutInfo={timeoutInfo}
          onSubmitted={handleSubmitted}
        />
      )}

      {!isAwaitingFeedback && isJobActive && !hasLiveActivityCard && (
        <div className="card card-pad row-between" style={{ padding: '12px 16px' }}>
          <div className="row gap-sm">
            <span className="dot dot-ok dot-pulse" />
            <span className="text-sm" style={{ fontWeight: 500 }}>
              {job.status === 'generating_report'
                ? 'Writing final report…'
                : `Working on Iteration ${Math.max(1, job.current_iteration)} of ${job.max_iterations}`}
            </span>
            {liveAgentStatus && <span className="badge badge-info">{liveAgentStatus}</span>}
          </div>
          {job.investigation_mode === 'coinvestigate' && job.status === 'running' && (
            <span className="text-xs muted">
              Will pause for feedback when this iteration finishes
            </span>
          )}
        </div>
      )}
    </div>
  );
}
