/**
 * Form state, defaults, profile seeding, and payload builder for "+ New Jobs" (M2.2a + M2.2b/c + M2.2e).
 *
 * Keeps basic fields (`short_title`, `description`, `max_iterations`,
 * `use_hypotheses`) alongside schema-driven pipeline & plugin customization
 * seeded from `/pipeline/profiles`, `/pipeline/plugins`, and `/pipeline/schema`.
 * Defaults to co-investigation mode (`coinvestigate` + `interactive`).
 */
import type { CreateJobInput, InvestigationMode } from '@/api/types/jobs';
import type {
  PipelineConfigOverride,
  PipelinePluginDescriptor,
  PipelineProfileInfo,
  PipelineSchemaResponse,
} from '@/api/types/pipeline';
import { coerceSchemaValues, toSchemaDraft } from '@/components/schema-form';

/** Envelope keys handled directly by each plugin card rather than generic `<SchemaFields />`. */
export const PLUGIN_ENVELOPE_EXCLUDED_KEYS: ReadonlySet<string> = new Set([
  'name',
  'enabled',
  'config',
]);

/** Draft state for a single dynamically discovered plugin entry. */
export interface PluginDraft {
  enabled: boolean;
  /** Envelope overrides from `plugin_entry_schema` (excluding `name`, `enabled`, `config`). */
  envelope: Record<string, unknown>;
  /** Plugin-specific config overrides matching `plugin.config_schema`. */
  config: Record<string, unknown>;
}

/** Optional basic + schema-driven pipeline fields housed inside `Advanced >`. */
export interface AdvancedJobFields {
  shortTitle: string;
  description: string;
  maxIterations: string;
  useHypotheses: boolean;
  investigationMode: InvestigationMode;
  pipelineProfile: string;
  /** Tracks whether the user explicitly chose a profile (stopping mode-coupled auto-switching). */
  profileTouched: boolean;
  /** When true, `pipeline_config` is built from `pipelineSettingsDraft` + `pluginDrafts`. */
  customizePipeline: boolean;
  pipelineSettingsDraft: Record<string, unknown>;
  pluginDrafts: Record<string, PluginDraft>;
}

/** Default advanced fields: co-investigation mode paired with the `interactive` profile. */
export const DEFAULT_ADVANCED_FIELDS: AdvancedJobFields = {
  shortTitle: '',
  description: '',
  maxIterations: '3',
  useHypotheses: false,
  investigationMode: 'coinvestigate',
  pipelineProfile: 'interactive',
  profileTouched: false,
  customizePipeline: false,
  pipelineSettingsDraft: {},
  pluginDrafts: {},
};

/**
 * Seeds `pipelineSettingsDraft` and `pluginDrafts` from a server-returned
 * `PipelineProfileInfo.config` (or empty schema defaults when no profile is selected).
 */
export function seedPipelineDrafts(
  profile: PipelineProfileInfo | null,
  plugins: readonly PipelinePluginDescriptor[],
  schema: PipelineSchemaResponse | null,
): Pick<AdvancedJobFields, 'pipelineSettingsDraft' | 'pluginDrafts'> {
  const pipelineSettingsDraft = toSchemaDraft(
    schema?.pipeline_settings_schema,
    profile?.config.pipeline as Record<string, unknown> | undefined,
  );

  const profilePluginByName = new Map(
    (profile?.config.plugins ?? []).map((entry) => [entry.name, entry]),
  );

  const pluginDrafts: Record<string, PluginDraft> = {};
  for (const plugin of plugins) {
    const entry = profilePluginByName.get(plugin.name);
    if (entry) {
      pluginDrafts[plugin.name] = {
        enabled: entry.enabled !== false,
        envelope: toSchemaDraft(
          schema?.plugin_entry_schema,
          entry as unknown as Record<string, unknown>,
          PLUGIN_ENVELOPE_EXCLUDED_KEYS,
        ),
        config: toSchemaDraft(plugin.config_schema, entry.config),
      };
    } else {
      pluginDrafts[plugin.name] = {
        enabled: false,
        envelope: {},
        config: {},
      };
    }
  }

  return { pipelineSettingsDraft, pluginDrafts };
}

/**
 * Builds the `PipelineConfigOverride` payload generically from discovered schemas
 * and user draft values (remaining completely blind to concrete plugin definitions).
 */
export function buildSchemaPipelineConfig(
  advanced: AdvancedJobFields,
  plugins: readonly PipelinePluginDescriptor[],
  schema: PipelineSchemaResponse | null,
): PipelineConfigOverride | null {
  if (!advanced.customizePipeline || !schema) return null;

  const pipeline = coerceSchemaValues(
    schema.pipeline_settings_schema,
    advanced.pipelineSettingsDraft,
    { contextLabel: 'Pipeline settings' },
  );

  const pluginEntries: NonNullable<PipelineConfigOverride['plugins']> = [];
  for (const plugin of plugins) {
    const draft = advanced.pluginDrafts[plugin.name];
    if (!draft?.enabled) continue;

    const envelope = coerceSchemaValues(schema.plugin_entry_schema, draft.envelope, {
      excludeKeys: PLUGIN_ENVELOPE_EXCLUDED_KEYS,
      contextLabel: plugin.display_name,
    });
    const config = coerceSchemaValues(plugin.config_schema, draft.config, {
      contextLabel: plugin.display_name,
    });

    pluginEntries.push({
      name: plugin.name,
      enabled: true,
      ...envelope,
      ...(Object.keys(config).length > 0 ? { config } : {}),
    });
  }

  const out: PipelineConfigOverride = {};
  if (Object.keys(pipeline).length > 0) {
    out.pipeline = pipeline as PipelineConfigOverride['pipeline'];
  }
  out.plugins = pluginEntries;
  return out;
}

/** Validates inputs and constructs the `CreateJobInput` payload for `POST /api/v1/jobs`. */
export function buildCreateJobPayload(
  researchQuestion: string,
  files: File[],
  advanced: AdvancedJobFields,
  plugins: readonly PipelinePluginDescriptor[],
  schema: PipelineSchemaResponse | null,
): CreateJobInput {
  const question = researchQuestion.trim();
  if (!question) {
    throw new Error('Research question is required.');
  }

  const parsedIter = advanced.maxIterations.trim() ? Number(advanced.maxIterations) : null;
  if (parsedIter != null && (!Number.isInteger(parsedIter) || parsedIter < 1)) {
    throw new Error('max_iterations must be an integer >= 1.');
  }

  const pipelineConfig = buildSchemaPipelineConfig(advanced, plugins, schema);

  return {
    research_question: question,
    short_title: advanced.shortTitle.trim() || null,
    description: advanced.description.trim() || null,
    max_iterations: parsedIter,
    use_hypotheses: advanced.useHypotheses,
    investigation_mode: advanced.investigationMode,
    pipeline_profile: advanced.pipelineProfile || null,
    pipeline_config: pipelineConfig,
    data_files: files,
  };
}
