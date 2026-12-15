/**
 * Section metadata registry and slot contracts for the Discovery Dashboard (M3.2).
 *
 * Isolates the 6-section table (`DISCOVERY_SECTIONS`) and pluggable sub-view
 * contracts (`DiscoverySectionSlot`, `DiscoverySectionRenderContext`) so adding
 * M3.2a–M3.2f modules never bloats `DiscoveryPanel.tsx`.
 */
import type { ReactNode } from 'react';
import {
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
} from '@/api/types/knowledge';
import type { JobEvent, StageResult } from '@/api/types/pipeline';
import type { DiscoverySectionId } from './DiscoveryToolbar';
import type { FilteredKnowledge } from './filterKnowledge';

/** Context provided to any M3.2a–M3.2f sub-view renderer mounted inside `DiscoveryPanel`. */
export interface DiscoverySectionRenderContext {
  jobId: string;
  knowledge: JobKnowledgeResponse | null;
  filtered: FilteredKnowledge;
  pluginStagesByIter: ReadonlyMap<number, StageResult>;
  events: readonly JobEvent[];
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

/** Static descriptor for each of the 6 Discovery sections. */
export interface DiscoverySectionMeta {
  id: DiscoverySectionId;
  label: string;
  moduleId: string;
  changedKey: KnowledgeChangedKey;
  icon: ReactNode;
  getCount: (filtered: FilteredKnowledge) => number;
}

/** Single source of truth for all 6 Discovery sub-views (stat strip, focus headers, overview order). */
export const DISCOVERY_SECTIONS: readonly DiscoverySectionMeta[] = [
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
