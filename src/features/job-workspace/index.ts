/**
 * Public exports for the Job Workspace Shell module (M2.3).
 */
export {
  JobDetailView,
  type JobDetailViewProps,
  type JobWorkspaceTabContext,
} from './JobDetailView';
export { JobHeaderBar, type JobHeaderBarProps } from './JobHeaderBar';
export { JobSummaryCard, type JobSummaryCardProps } from './JobSummaryCard';
export {
  AwaitingFeedbackBanner,
  type AwaitingFeedbackBannerProps,
} from './AwaitingFeedbackBanner';
export { JobTabHost, type JobTabDefinition, type JobTabHostProps } from './JobTabHost';
export { buildJobTabs } from './jobTabs';
