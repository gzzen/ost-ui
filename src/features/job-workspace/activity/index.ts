/**
 * Public exports for the unified Activity Stream shared by Co-Investigation
 * (`ActivityCard`) and Discovery (`ActivitySection` / M3.2f).
 */
export {
  ActivityCard,
  type ActivityCardProps,
  type ActivityCardView,
} from './ActivityCard';
export {
  ActivityListView,
  type ActivityListViewProps,
} from './ActivityListView';
export { ActivityRow, type ActivityRowProps } from './ActivityRow';
export {
  ActivitySection,
  createActionsSectionSlot,
  type ActivitySectionProps,
} from './ActivitySection';
export {
  ActivitySummaryView,
  type ActivitySummaryViewProps,
} from './ActivitySummaryView';
export {
  aggregateActionCounts,
  buildActivityItems,
  eventBadgeClass,
  extractEventArtifactPaths,
  extractEventIteration,
  formatExecTime,
  summarizeActivity,
  summarizeEvent,
  type ActionActivityItem,
  type ActivityItem,
  type ActivitySourceFilter,
  type ActivitySummary,
  type BuildActivityOptions,
  type EventActivityItem,
} from './activityModel';
export {
  useActivitySource,
  type ActivitySourceState,
  type UseActivitySourceOptions,
} from './useActivitySource';
