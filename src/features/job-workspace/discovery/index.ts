/**
 * Public exports for the Discovery Dashboard Container (M3.2).
 */
export { DiscoveryPanel, type DiscoveryPanelProps } from './DiscoveryPanel';
export {
  DISCOVERY_SECTIONS,
  type DiscoverySectionMeta,
  type DiscoverySectionRenderContext,
  type DiscoverySectionSlot,
} from './discoverySections';
export {
  DiscoveryStreamBar,
  type DiscoveryStreamBarProps,
} from './DiscoveryStreamBar';
export {
  DiscoveryOverviewMeta,
  type DiscoveryOverviewMetaProps,
} from './DiscoveryOverviewMeta';
export {
  DiscoveryToolbar,
  type DiscoverySectionId,
  type DiscoveryToolbarProps,
  type DiscoveryViewMode,
} from './DiscoveryToolbar';
export {
  DiscoveryStatStrip,
  type DiscoveryStatItem,
  type DiscoveryStatStripProps,
} from './DiscoveryStatStrip';
export {
  collectAvailableIterations,
  filterKnowledgeByIteration,
  getStageIteration,
  getSummaryArtifactPath,
  indexStagesByIteration,
  type FilteredKnowledge,
} from './filterKnowledge';
