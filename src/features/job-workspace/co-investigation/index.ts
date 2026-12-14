/**
 * Public exports for the Co-Investigation Thread & Feedback module (M3.1).
 */
export {
  CoInvestigationPanel,
  type CoInvestigationPanelProps,
} from './CoInvestigationPanel';
export { FeedbackBubble, type FeedbackBubbleProps } from './FeedbackBubble';
export { FeedbackComposer, type FeedbackComposerProps } from './FeedbackComposer';
export { InlinePlotCard, type InlinePlotCardProps } from './InlinePlotCard';
export {
  IterationTurnCard,
  type IterationTurnCardProps,
} from './IterationTurnCard';
export {
  buildCoInvestigationTurns,
  confidenceTone,
  formatCountdown,
  parseCoInvestigationEvents,
  type ParsedCoInvEvents,
  type TurnData,
} from './buildTurns';
