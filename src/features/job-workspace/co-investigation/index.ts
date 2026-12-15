/**
 * Public exports for the Co-Investigation Thread & Feedback module (M3.1).
 */
export {
  CoInvestigationPanel,
  type CoInvestigationPanelProps,
} from './CoInvestigationPanel';
export {
  CompletionReadinessBadges,
  CompletionReadinessCard,
  type CompletionReadinessBadgesProps,
  type CompletionReadinessCardProps,
} from './CompletionReadinessCard';
export { FeedbackBubble, type FeedbackBubbleProps } from './FeedbackBubble';
export { FeedbackComposer, type FeedbackComposerProps } from './FeedbackComposer';
export { InlinePlotCard, type InlinePlotCardProps } from './InlinePlotCard';
export {
  IterationTurnCard,
  type IterationTurnCardProps,
} from './IterationTurnCard';
export {
  ThreadCard,
  type ThreadCardProps,
  type ThreadCardTone,
} from './ThreadCard';
export {
  ThreadItemRenderer,
  type ThreadItemRendererProps,
  type ThreadRenderContext,
} from './ThreadItemRenderer';
export {
  buildThreadItems,
  type ActivityThreadItem,
  type BuildThreadItemsInput,
  type CompletionReadinessThreadItem,
  type FeedbackThreadItem,
  type IterationSummaryThreadItem,
  type ReviewThreadItem,
  type ThreadItem,
} from './threadItems';
export {
  buildCoInvestigationTurns,
  confidenceTone,
  formatCountdown,
  parseCoInvestigationEvents,
  type ParsedCoInvEvents,
  type TurnData,
} from './buildTurns';
