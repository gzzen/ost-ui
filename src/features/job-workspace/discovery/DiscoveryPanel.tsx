/**
 * Discovery Dashboard Container (M3.2).
 *
 * Orchestrates live SSE stream controls, consensus answer, dataset chips,
 * iteration filtering (`All Iterations` / numeric stepper), and the 6-metric
 * stat strip. Section metadata and slot contracts live in `./discoverySections.tsx`.
 */
import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type {
  JobKnowledgeResponse,
  KnowledgeChangedKey,
  KnowledgeUpdatedEvent,
} from '@/api/types/knowledge';
import type { JobEvent, StageResult } from '@/api/types/pipeline';
import { ErrorBanner } from '@/components/ui';
import type { EventStreamStatus } from '@/hooks/useJobEventStream';
import { DiscoveryOverviewMeta } from './DiscoveryOverviewMeta';
import {
  DISCOVERY_SECTIONS,
  type DiscoverySectionRenderContext,
  type DiscoverySectionSlot,
} from './discoverySections';
import { DiscoveryStatStrip, type DiscoveryStatItem } from './DiscoveryStatStrip';
import { DiscoveryStreamBar } from './DiscoveryStreamBar';
import {
  DiscoveryToolbar,
  type DiscoverySectionId,
  type DiscoveryViewMode,
} from './DiscoveryToolbar';
import {
  collectAvailableIterations,
  filterKnowledgeByIteration,
  indexStagesByIteration,
} from './filterKnowledge';

export interface DiscoveryPanelProps {
  jobId: string;
  knowledge: JobKnowledgeResponse | null;
  knowledgeLoading: boolean;
  knowledgeError: string | null;
  iterationSummaryStages: readonly StageResult[];
  /** Live SSE event stream frames shared with unified activity sub-views. */
  events?: readonly JobEvent[];
  streamState: EventStreamStatus;
  lastKnowledgeUpdate: KnowledgeUpdatedEvent | null;
  actionsSignal: number;
  isJobActive: boolean;
  onRefreshKnowledge: () => void;
  onPauseStream: () => void;
  onResumeStream: () => void;
  onOpenArtifact: (relPath: string) => void;
  /** Opt-in M3.2a–M3.2f sub-view renderers keyed by section ID. */
  sections?: Partial<Record<DiscoverySectionId, DiscoverySectionSlot>>;
}

/** Discovery Dashboard container orchestrating live stream bar, iteration filters, stat strip, and opt-in sub-views. */
export function DiscoveryPanel({
  jobId,
  knowledge,
  knowledgeLoading,
  knowledgeError,
  iterationSummaryStages,
  events = [],
  streamState,
  lastKnowledgeUpdate,
  actionsSignal,
  isJobActive,
  onRefreshKnowledge,
  onPauseStream,
  onResumeStream,
  onOpenArtifact,
  sections = {},
}: DiscoveryPanelProps) {
  const [activeSection, setActiveSection] = useState<DiscoveryViewMode>('all');
  const [selectedIteration, setSelectedIteration] = useState<number | null>(null);

  const pluginStagesByIter = useMemo(
    () => indexStagesByIteration(iterationSummaryStages),
    [iterationSummaryStages],
  );

  const availableIterations = useMemo(
    () => collectAvailableIterations(knowledge, pluginStagesByIter),
    [knowledge, pluginStagesByIter],
  );

  const filtered = useMemo(
    () => filterKnowledgeByIteration(knowledge, pluginStagesByIter, selectedIteration),
    [knowledge, pluginStagesByIter, selectedIteration],
  );

  const recentlyChanged = useMemo(
    () => new Set<KnowledgeChangedKey>(lastKnowledgeUpdate?.changed ?? []),
    [lastKnowledgeUpdate],
  );

  if (knowledgeLoading && !knowledge) {
    return <div className="card empty-state">Loading discovery state…</div>;
  }

  const statItems: DiscoveryStatItem[] = DISCOVERY_SECTIONS.map((meta) => ({
    target: meta.id,
    label: meta.label,
    count: meta.getCount(filtered),
    changedKey: meta.changedKey,
    icon: meta.icon,
  }));

  const liveAgentStatus = lastKnowledgeUpdate?.agent_status ?? knowledge?.agent_status ?? null;

  const makeRenderCtx = (compact: boolean): DiscoverySectionRenderContext => ({
    jobId,
    knowledge,
    filtered,
    pluginStagesByIter,
    events,
    selectedIteration,
    actionsSignal,
    isJobActive,
    compact,
    onFocusSection: (target) => setActiveSection(target),
    onOpenArtifact,
  });

  const mountedSections = DISCOVERY_SECTIONS.filter((meta) => Boolean(sections[meta.id]));
  const focusedMeta =
    activeSection === 'all'
      ? null
      : (DISCOVERY_SECTIONS.find((m) => m.id === activeSection) ?? null);

  return (
    <div className="stack gap-lg">
      <DiscoveryStreamBar
        streamState={streamState}
        liveAgentStatus={liveAgentStatus}
        agentStatusUpdatedAt={knowledge?.agent_status_updated_at ?? null}
        lastKnowledgeUpdate={lastKnowledgeUpdate}
        isJobActive={isJobActive}
        onPauseStream={onPauseStream}
        onResumeStream={onResumeStream}
        onRefreshKnowledge={onRefreshKnowledge}
      />

      <ErrorBanner message={knowledgeError} />

      <DiscoveryOverviewMeta jobId={jobId} knowledge={knowledge} />

      <DiscoveryToolbar
        availableIterations={availableIterations}
        selectedIteration={selectedIteration}
        onSelectIteration={setSelectedIteration}
      />

      {activeSection === 'all' ? (
        <div className="stack" style={{ gap: 22 }}>
          <DiscoveryStatStrip
            items={statItems}
            recentlyChanged={recentlyChanged}
            streamState={streamState}
            onSelectSection={setActiveSection}
          />

          {mountedSections.length === 0 ? (
            <div className="card empty-state">
              <div>Discovery container ready.</div>
              <p>
                Add individual sub-views (M3.2a Summaries, M3.2b Hypotheses, M3.2c Findings,
                M3.2d Literature, M3.2e Visualizations, M3.2f Actions) to populate this dashboard.
              </p>
            </div>
          ) : (
            mountedSections.map((meta) => {
              const slot = sections[meta.id]!;
              const count = meta.getCount(filtered);
              const heading = slot.overviewTitle
                ? slot.overviewTitle(filtered)
                : `${meta.label} (${count})`;
              return (
                <section key={meta.id} className="stack gap-sm">
                  <div className="row-between">
                    <div className="section-label mb-0">
                      {heading}
                    </div>
                    {count > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setActiveSection(meta.id)}
                      >
                        {slot.focusLabel ?? 'Focus →'}
                      </button>
                    )}
                  </div>
                  {slot.render(makeRenderCtx(true))}
                </section>
              );
            })
          )}
        </div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row gap-sm">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('all')}
            >
              <ArrowLeft size={13} />
              All
            </button>
            <span className="section-label mb-0">
              {focusedMeta?.label ?? activeSection} (
              {focusedMeta ? focusedMeta.getCount(filtered) : 0})
            </span>
          </div>

          {sections[activeSection] ? (
            sections[activeSection]!.render(makeRenderCtx(false))
          ) : (
            <div className="card empty-state">
              <div>
                {focusedMeta
                  ? `${focusedMeta.label} (${focusedMeta.moduleId})`
                  : activeSection}{' '}
                is not mounted yet.
              </div>
              <p>
                {focusedMeta ? focusedMeta.getCount(filtered) : 0} item
                {focusedMeta && focusedMeta.getCount(filtered) === 1 ? '' : 's'} available in the
                current iteration filter.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
