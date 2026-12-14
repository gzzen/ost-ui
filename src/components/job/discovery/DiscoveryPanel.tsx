/**
 * Discovery Dashboard Container (M3.2).
 *
 * Orchestrates live SSE stream controls, consensus answer, dataset chips,
 * iteration filtering (`All Iterations` / numeric stepper), and the 6-metric
 * stat strip. Individual sub-views (`M3.2a`–`M3.2f`) are opt-in pluggable
 * renderers passed via `sections`.
 */
import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  FileText,
  FlaskConical,
  Lightbulb,
  Terminal,
} from 'lucide-react';
import type {
  JobKnowledgeResponse,
  KnowledgeChangedKey,
  KnowledgeUpdatedEvent,
} from '../../../api/types/knowledge';
import type { StageResult } from '../../../api/types/pipeline';
import type { EventStreamStatus } from '../../../hooks/useJobEventStream';
import { ErrorBanner } from '../../ui';
import { DiscoveryOverviewMeta } from './DiscoveryOverviewMeta';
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
  type FilteredKnowledge,
} from './filterKnowledge';

/** Context provided to any M3.2a–M3.2f sub-view renderer mounted inside `DiscoveryPanel`. */
export interface DiscoverySectionRenderContext {
  jobId: string;
  knowledge: JobKnowledgeResponse | null;
  filtered: FilteredKnowledge;
  pluginStagesByIter: ReadonlyMap<number, StageResult>;
  selectedIteration: number | null;
  actionsSignal: number;
  isJobActive: boolean;
  /** True when rendered inside the unified `'all'` overview rather than focused mode. */
  compact: boolean;
  onFocusSection: (section: DiscoverySectionId) => void;
  onOpenArtifact: (relPath: string) => void;
}

/** Pluggable descriptor for a single M3.2a–M3.2f sub-view. */
export interface DiscoverySectionSlot {
  /** Heading shown above the section in unified `'all'` mode. */
  overviewTitle?: (filtered: FilteredKnowledge) => string;
  /** Label for the focus link in unified `'all'` mode (defaults to `'Focus →'`). */
  focusLabel?: string;
  render: (ctx: DiscoverySectionRenderContext) => ReactNode;
}

export interface DiscoveryPanelProps {
  jobId: string;
  knowledge: JobKnowledgeResponse | null;
  knowledgeLoading: boolean;
  knowledgeError: string | null;
  iterationSummaryStages: readonly StageResult[];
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

interface DiscoverySectionMeta {
  id: DiscoverySectionId;
  label: string;
  moduleId: string;
  changedKey: KnowledgeChangedKey;
  icon: ReactNode;
  getCount: (filtered: FilteredKnowledge) => number;
}

/** Single source of truth for all 6 Discovery sub-views (stat strip, focus headers, and overview order). */
const DISCOVERY_SECTIONS: readonly DiscoverySectionMeta[] = [
  {
    id: 'summaries',
    label: 'Summaries',
    moduleId: 'M3.2a',
    changedKey: 'iteration_summaries',
    icon: <FileText size={13} />,
    getCount: (f) => f.summaries.length,
  },
  {
    id: 'hypotheses',
    label: 'Hypotheses',
    moduleId: 'M3.2b',
    changedKey: 'hypotheses',
    icon: <Lightbulb size={13} />,
    getCount: (f) => f.hypotheses.length,
  },
  {
    id: 'findings',
    label: 'Findings',
    moduleId: 'M3.2c',
    changedKey: 'findings',
    icon: <FlaskConical size={13} />,
    getCount: (f) => f.findings.length,
  },
  {
    id: 'visualizations',
    label: 'Visualizations',
    moduleId: 'M3.2e',
    changedKey: 'visualizations',
    icon: <BarChart3 size={13} />,
    getCount: (f) => f.visualizations.length,
  },
  {
    id: 'literature',
    label: 'Literature',
    moduleId: 'M3.2d',
    changedKey: 'literature',
    icon: <BookOpen size={13} />,
    getCount: (f) => f.literature.length + f.searches.length,
  },
  {
    id: 'actions',
    label: 'Actions',
    moduleId: 'M3.2f',
    changedKey: 'actions',
    icon: <Terminal size={13} />,
    getCount: (f) => f.totalActions,
  },
];

/** Discovery Dashboard container orchestrating live stream bar, iteration filters, stat strip, and opt-in sub-views. */
export function DiscoveryPanel({
  jobId,
  knowledge,
  knowledgeLoading,
  knowledgeError,
  iterationSummaryStages,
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
    <div className="stack" style={{ gap: 16 }}>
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
                <section key={meta.id} className="stack" style={{ gap: 8 }}>
                  <div className="row-between">
                    <div className="section-label" style={{ marginBottom: 0 }}>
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
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('all')}
            >
              <ArrowLeft size={13} />
              All
            </button>
            <span className="section-label" style={{ marginBottom: 0 }}>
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
