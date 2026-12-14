/**
 * Public exports for the GPT-like New Job entry page module (M2.2).
 */
export { NewJobView, type NewJobViewProps } from './NewJobView';
export { DataFilesField, type DataFilesFieldProps } from './DataFilesField';
export {
  AdvancedOptionsPanel,
  type AdvancedOptionsPanelProps,
  type AdvancedTabId,
} from './AdvancedOptionsPanel';
export { GeneralOptionsTab, type GeneralOptionsTabProps } from './GeneralOptionsTab';
export { PipelineOptionsTab, type PipelineOptionsTabProps } from './PipelineOptionsTab';
export { PluginConfigCard, type PluginConfigCardProps } from './PluginConfigCard';
export { PluginsOptionsTab, type PluginsOptionsTabProps } from './PluginsOptionsTab';
export {
  buildCreateJobPayload,
  buildSchemaPipelineConfig,
  DEFAULT_ADVANCED_FIELDS,
  PLUGIN_ENVELOPE_EXCLUDED_KEYS,
  seedPipelineDrafts,
  type AdvancedJobFields,
  type PluginDraft,
} from './jobForm';
