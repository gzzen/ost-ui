/**
 * Public exports for the shared Review module powering both Co-Investigation
 * (`ReviewCard`) and the workspace Reviews tab (`ReviewsPanel` / M4.1).
 */
export { ReviewCard, type ReviewCardProps } from './ReviewCard';
export { ReviewsPanel, type ReviewsPanelProps } from './ReviewsPanel';
export {
  StageArtifactPreview,
  type StageArtifactPreviewProps,
} from './StageArtifactPreview';
export {
  extractReviewStages,
  groupReviewRounds,
  isIterationSummaryStage,
  parseReviewStage,
  summarizeReviews,
  type ParsedReviewStage,
  type ReviewRoundGroup,
  type ReviewsSummary,
} from './reviewModel';
