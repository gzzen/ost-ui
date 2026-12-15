/**
 * Unified activity data model merging Analysis Actions (`/actions`) and live
 * lifecycle SSE frames (`/events`) into a single chronological stream.
 *
 * Shared by both the Co-Investigation `ActivityCard` and the Discovery
 * `ActivitySection` so both surfaces stay 100% consistent in filtering,
 * summarization, and artifact extraction.
 */
import type { AnalysisActionItem } from '@/api/types/knowledge';
import type { JobEvent } from '@/api/types/pipeline';

/** Filter selecting which underlying stream sources are visible. */
export type ActivitySourceFilter = 'all' | 'actions' | 'events';

/** Normalized entry originating from `GET /api/v1/jobs/{id}/actions`. */
export interface ActionActivityItem {
  source: 'action';
  id: string;
  iteration: number | null;
  ts: string;
  label: string;
  summary: string;
  success: boolean;
  executionTime: number | null;
  artifactPaths: string[];
  action: AnalysisActionItem;
}

/** Normalized entry originating from `GET /api/v1/jobs/{id}/events` (SSE). */
export interface EventActivityItem {
  source: 'event';
  id: string;
  iteration: number | null;
  ts: string;
  label: string;
  summary: string;
  success: boolean;
  executionTime: null;
  artifactPaths: string[];
  event: JobEvent;
}

/** Discriminated union of any entry rendered in the unified activity stream. */
export type ActivityItem = ActionActivityItem | EventActivityItem;

/** Compact roll-up stats displayed by `ActivitySummaryView`. */
export interface ActivitySummary {
  totalActions: number;
  totalEvents: number;
  failedCount: number;
  countsByType: Array<[string, number]>;
  totalExecSeconds: number;
  artifactPaths: string[];
  latestItem: ActivityItem | null;
}

/** Options controlling how actions and SSE events are filtered and merged. */
export interface BuildActivityOptions {
  /** Restrict to one 1-based iteration, or `null` to include all iterations & job-level events. */
  iteration: number | null;
  /** Restrict which source streams are included (`'all' | 'actions' | 'events'`). */
  sourceFilter?: ActivitySourceFilter;
  /** Optional `AnalysisActionItem.action` filter (e.g. `'execute_code'`). */
  actionType?: string;
  /** When false (default), suppresses repetitive `knowledge_updated` pings with unchanged status. */
  includeRawEvents?: boolean;
}

/** Formats execution duration in seconds into `420ms` or `2.35s`. */
export function formatExecTime(sec: number | null | undefined): string | null {
  if (sec == null || Number.isNaN(sec)) return null;
  if (sec < 1) return `${Math.round(sec * 1000)}ms`;
  return `${sec.toFixed(2)}s`;
}

/** Extracts the 1-based iteration associated with an SSE event, if any. */
export function extractEventIteration(evt: JobEvent): number | null {
  const d = evt.data;
  if (typeof d.iteration === 'number' && d.iteration >= 1) return d.iteration;
  if (typeof d.current_iteration === 'number' && d.current_iteration >= 1) {
    return d.current_iteration;
  }
  return null;
}

/** Collects unique workspace-relative artifact paths referenced inside an SSE event payload. */
export function extractEventArtifactPaths(evt: JobEvent): string[] {
  const paths: string[] = [];
  const data = evt.data;
  if (data.artifact && typeof data.artifact === 'object') {
    const p = (data.artifact as { path?: unknown }).path;
    if (typeof p === 'string' && p) paths.push(p);
  }
  if (Array.isArray(data.artifacts)) {
    for (const a of data.artifacts) {
      if (a && typeof a === 'object' && typeof (a as { path?: unknown }).path === 'string') {
        const p = (a as { path: string }).path;
        if (p) paths.push(p);
      }
    }
  }
  if (typeof data.result_path === 'string' && data.result_path) {
    paths.push(data.result_path);
  }
  if (typeof data.summary_artifact === 'string' && data.summary_artifact) {
    paths.push(data.summary_artifact);
  }
  if (typeof data.summary_json_artifact === 'string' && data.summary_json_artifact) {
    paths.push(data.summary_json_artifact);
  }
  if (Array.isArray(data.visualizations)) {
    for (const v of data.visualizations) {
      if (typeof v === 'string' && v) {
        paths.push(v);
      } else if (v && typeof v === 'object' && typeof (v as { path?: unknown }).path === 'string') {
        const p = (v as { path: string }).path;
        if (p) paths.push(p);
      }
    }
  }
  return Array.from(new Set(paths));
}

/** Builds a concise 1-line human summary for an SSE `JobEvent`. */
export function summarizeEvent(evt: JobEvent): string {
  const d = evt.data;
  if (evt.event === 'knowledge_updated') {
    const parts: string[] = [];
    if (typeof d.agent_status === 'string' && d.agent_status) {
      parts.push(d.agent_status);
    }
    if (Array.isArray(d.changed) && d.changed.length > 0) {
      parts.push(`updated: ${d.changed.map(String).join(', ')}`);
    }
    return parts.join(' · ');
  }
  if (evt.event === 'awaiting_feedback') {
    const parts: string[] = [];
    if (typeof d.iteration === 'number') parts.push(`Iter ${d.iteration} paused`);
    if (d.ready_to_conclude === true) parts.push('ready to conclude');
    const title =
      (typeof d.headline === 'string' && d.headline) ||
      (typeof d.summary === 'string' && d.summary) ||
      '';
    if (title) parts.push(title);
    return parts.join(' · ');
  }
  if (evt.event === 'feedback_received') {
    const parts: string[] = [];
    if (typeof d.iteration === 'number') parts.push(`Iter ${d.iteration}`);
    if (typeof d.outcome === 'string' && d.outcome) parts.push(`outcome: ${d.outcome}`);
    if (typeof d.has_feedback === 'boolean') {
      parts.push(d.has_feedback ? 'with guidance' : 'no text');
    }
    return parts.join(' · ');
  }
  if (typeof d.headline === 'string' && d.headline) return d.headline;
  if (typeof d.summary === 'string' && d.summary) return d.summary;
  if (typeof d.error === 'string' && d.error) return d.error;
  if (typeof d.version === 'number') return `Report v${d.version}`;
  if (typeof d.status === 'string') return `status: ${d.status}`;
  if (typeof d.iteration === 'number') return `Iteration ${d.iteration}`;
  return '';
}

/** Maps an SSE event name to its status badge tone class. */
export function eventBadgeClass(eventName: string): string {
  if (eventName === 'knowledge_updated') return 'badge-info';
  if (eventName === 'awaiting_feedback') return 'badge-warn';
  if (eventName === 'feedback_received' || eventName === 'job_completed') return 'badge-success';
  if (eventName === 'job_failed') return 'badge-danger';
  return 'badge-neutral';
}

/** Aggregates `knowledge.action_counts` across all iterations or a single iteration. */
export function aggregateActionCounts(
  actionCounts: Record<string, Record<string, number>> | undefined,
  iteration: number | null,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [iterKey, perType] of Object.entries(actionCounts || {})) {
    if (iteration != null && Number(iterKey) !== iteration) continue;
    for (const [type, count] of Object.entries(perType || {})) {
      counts[type] = (counts[type] ?? 0) + count;
    }
  }
  return counts;
}

/** Parses ISO timestamp into epoch ms for stable chronological sorting (`0` if invalid). */
function parseTsMs(ts: string): number {
  const ms = Date.parse(ts);
  return Number.isNaN(ms) ? 0 : ms;
}

/** Merges analysis actions and SSE lifecycle events into a filtered, chronological `ActivityItem[]`. */
export function buildActivityItems(
  actions: readonly AnalysisActionItem[],
  events: readonly JobEvent[],
  options: BuildActivityOptions,
): ActivityItem[] {
  const {
    iteration,
    sourceFilter = 'all',
    actionType = '',
    includeRawEvents = false,
  } = options;

  const merged: Array<{ item: ActivityItem; sortMs: number; order: number }> = [];
  let order = 0;

  if (sourceFilter !== 'events') {
    for (let i = 0; i < actions.length; i += 1) {
      const act = actions[i];
      if (iteration != null && act.iteration !== iteration) continue;
      if (actionType && act.action !== actionType) continue;

      const item: ActionActivityItem = {
        source: 'action',
        id: `act-${act.iteration}-${act.timestamp}-${act.action}-${i}`,
        iteration: act.iteration,
        ts: act.timestamp,
        label: act.action,
        summary: act.description || act.query || '—',
        success: act.success,
        executionTime: act.execution_time,
        artifactPaths: act.plots ?? [],
        action: act,
      };
      merged.push({ item, sortMs: parseTsMs(act.timestamp), order: order++ });
    }
  }

  if (sourceFilter !== 'actions' && !actionType) {
    let lastAgentStatus: string | null = null;

    for (let i = 0; i < events.length; i += 1) {
      const evt = events[i];
      const evtIter = extractEventIteration(evt);
      if (iteration != null && evtIter !== iteration) continue;

      // In default mode, suppress noisy `knowledge_updated` frames that repeat the same agent_status
      // or only announce deltas already reflected by action rows.
      if (!includeRawEvents && evt.event === 'knowledge_updated') {
        const status =
          typeof evt.data.agent_status === 'string' && evt.data.agent_status.trim()
            ? evt.data.agent_status.trim()
            : null;
        if (!status || status === lastAgentStatus) {
          continue;
        }
        lastAgentStatus = status;
      }

      const isFailure =
        evt.event === 'job_failed' ||
        evt.data.status === 'error' ||
        evt.data.status === 'timed_out';

      const item: EventActivityItem = {
        source: 'event',
        id: `evt-${evt.ephemeral ? 'live' : evt.seq}-${evt.event}-${i}`,
        iteration: evtIter,
        ts: evt.ts,
        label: evt.event,
        summary: summarizeEvent(evt),
        success: !isFailure,
        executionTime: null,
        artifactPaths: extractEventArtifactPaths(evt),
        event: evt,
      };
      merged.push({ item, sortMs: parseTsMs(evt.ts), order: order++ });
    }
  }

  merged.sort((a, b) => a.sortMs - b.sortMs || a.order - b.order);
  return merged.map((entry) => entry.item);
}

/** Computes compact roll-up metrics for `ActivitySummaryView` from merged items + `action_counts`. */
export function summarizeActivity(
  items: readonly ActivityItem[],
  actionCounts: Record<string, Record<string, number>> | undefined,
  iteration: number | null,
): ActivitySummary {
  const countsMap = aggregateActionCounts(actionCounts, iteration);
  let loadedActions = 0;
  let totalEvents = 0;
  let failedCount = 0;
  let totalExecSeconds = 0;
  const artifactSet = new Set<string>();
  const loadedTypeCounts: Record<string, number> = {};

  for (const item of items) {
    for (const p of item.artifactPaths) artifactSet.add(p);
    if (!item.success) failedCount += 1;

    if (item.source === 'action') {
      loadedActions += 1;
      loadedTypeCounts[item.label] = (loadedTypeCounts[item.label] ?? 0) + 1;
      if (item.executionTime != null) totalExecSeconds += item.executionTime;
    } else {
      totalEvents += 1;
    }
  }

  // Prefer server `action_counts` when available, falling back to loaded action items.
  const hasServerCounts = Object.keys(countsMap).length > 0;
  const effectiveCounts = hasServerCounts ? countsMap : loadedTypeCounts;
  const countsByType = Object.entries(effectiveCounts).sort((a, b) => b[1] - a[1]);
  const totalFromCounts = countsByType.reduce((sum, [, n]) => sum + n, 0);

  return {
    totalActions: Math.max(totalFromCounts, loadedActions),
    totalEvents,
    failedCount,
    countsByType,
    totalExecSeconds,
    artifactPaths: Array.from(artifactSet),
    latestItem: items.length > 0 ? items[items.length - 1] : null,
  };
}
