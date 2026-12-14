/**
 * Public exports for the GPT-like New Job entry page module (M2.2).
 */
export { NewJobView, type NewJobViewProps } from './NewJobView';
export { DataFilesField, type DataFilesFieldProps } from './DataFilesField';
export {
  AdvancedOptionsPanel,
  type AdvancedOptionsPanelProps,
} from './AdvancedOptionsPanel';
export { PipelineSection, type PipelineSectionProps } from './PipelineSection';
export {
  buildCreateJobPayload,
  buildSchemaPipelineConfig,
  DEFAULT_ADVANCED_FIELDS,
  PLUGIN_ENVELOPE_EXCLUDED_KEYS,
  seedPipelineDrafts,
  type AdvancedJobFields,
  type PluginDraft,
} from './jobForm';
