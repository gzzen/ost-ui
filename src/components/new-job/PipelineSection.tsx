/**
 * Schema-driven Investigation Mode, Pipeline Profile, and Plugin Configuration section.
 *
 * Renders profile options from `GET /pipeline/profiles`, pipeline guardrails from
 * `GET /pipeline/schema`, and per-plugin config forms from `GET /pipeline/plugins`
 * via `<SchemaFields />` — remaining completely blind to which profiles or plugins
 * exist on the server.
 */
import { useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
import type { InvestigationMode } from '../../api/types/jobs';
import type { PipelinePluginDescriptor } from '../../api/types/pipeline';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { SchemaFields } from '../schema-form';
import { ErrorBanner } from '../ui';
import {
  PLUGIN_ENVELOPE_EXCLUDED_KEYS,
  seedPipelineDrafts,
  type AdvancedJobFields,
  type PluginDraft,
} from './jobForm';

export interface PipelineSectionProps {
  fields: AdvancedJobFields;
  meta: PipelineMetadataState;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Single dynamically discovered plugin card driven by `plugin.config_schema` and `plugin_entry_schema`. */
function PluginConfigCard({
  plugin,
  draft,
  profileDefaults,
  envelopeSchema,
  onChange,
}: {
  plugin: PipelinePluginDescriptor;
  draft: PluginDraft;
  profileDefaults: {
    envelope?: Record<string, unknown>;
    config?: Record<string, unknown>;
  };
  envelopeSchema: PipelineMetadataState['schema'];
  onChange: (next: PluginDraft) => void;
}) {
  const [showEnvelope, setShowEnvelope] = useState(false);

  const hasConfigFields = Boolean(
    plugin.config_schema?.properties && Object.keys(plugin.config_schema.properties).length > 0,
  );

  const envelopeProps = envelopeSchema?.plugin_entry_schema?.properties ?? {};
  const hasEnvelopeFields = Object.keys(envelopeProps).some(
    (k) => !PLUGIN_ENVELOPE_EXCLUDED_KEYS.has(k),
  );

  return (
    <div
      className="card"
      style={{
        padding: '12px 14px',
        background: draft.enabled ? 'var(--surface)' : 'var(--bg)',
      }}
    >
      <div className="stack" style={{ gap: 10 }}>
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <label className="checkbox-row" style={{ alignItems: 'flex-start' }}>
            <input
              type="checkbox"
              style={{ marginTop: 3 }}
              checked={draft.enabled}
              onChange={(e) => onChange({ ...draft, enabled: e.target.checked })}
            />
            <div>
              <div className="row" style={{ gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{plugin.display_name}</span>
                <span className="mono text-xs subtle">{plugin.name}</span>
                {plugin.hooks.map((h) => (
                  <span key={h} className="badge badge-neutral">
                    {h}
                  </span>
                ))}
              </div>
              {plugin.description && (
                <p className="text-xs muted" style={{ margin: '3px 0 0' }}>
                  {plugin.description}
                </p>
              )}
            </div>
          </label>
        </div>

        {draft.enabled && (
          <div className="stack" style={{ gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            {hasConfigFields ? (
              <SchemaFields
                schema={plugin.config_schema}
                values={draft.config}
                defaults={profileDefaults.config}
                onChange={(key, val) =>
                  onChange({
                    ...draft,
                    config: { ...draft.config, [key]: val },
                  })
                }
              />
            ) : (
              <span className="text-xs subtle">No configurable parameters for this plugin.</span>
            )}

            {hasEnvelopeFields && (
              <div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ paddingLeft: 0 }}
                  onClick={() => setShowEnvelope((v) => !v)}
                >
                  {showEnvelope ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  Execution options
                </button>
                {showEnvelope && (
                  <div style={{ marginTop: 8 }}>
                    <SchemaFields
                      schema={envelopeSchema?.plugin_entry_schema}
                      values={draft.envelope}
                      defaults={{
                        hooks: plugin.hooks,
                        ...profileDefaults.envelope,
                      }}
                      excludeKeys={PLUGIN_ENVELOPE_EXCLUDED_KEYS}
                      onChange={(key, val) =>
                        onChange({
                          ...draft,
                          envelope: { ...draft.envelope, [key]: val },
                        })
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Dynamic Mode, Profile, and schema-driven Pipeline/Plugin customization controls. */
export function PipelineSection({ fields, meta, onPatch }: PipelineSectionProps) {
  const selectedProfile =
    meta.profiles.find((p) => p.name === fields.pipelineProfile) ?? null;

  const handleProfileChange = (nextProfileName: string, touched: boolean) => {
    const nextProfile = meta.profiles.find((p) => p.name === nextProfileName) ?? null;
    const seeded = meta.loaded
      ? seedPipelineDrafts(nextProfile, meta.plugins, meta.schema)
      : {};
    onPatch({
      pipelineProfile: nextProfileName,
      profileTouched: touched,
      ...seeded,
    });
  };

  const handleModeChange = (nextMode: InvestigationMode) => {
    const patch: Partial<AdvancedJobFields> = { investigationMode: nextMode };
    if (!fields.profileTouched) {
      // Auto-pair coinvestigate with 'interactive' when available on the server.
      const hasInteractive =
        !meta.loaded || meta.profiles.some((p) => p.name === 'interactive');
      const nextProfileName = nextMode === 'coinvestigate' && hasInteractive ? 'interactive' : '';
      const nextProfile = meta.profiles.find((p) => p.name === nextProfileName) ?? null;
      patch.pipelineProfile = nextProfileName;
      if (meta.loaded) {
        Object.assign(patch, seedPipelineDrafts(nextProfile, meta.plugins, meta.schema));
      }
    }
    onPatch(patch);
  };

  const handleToggleCustomize = () => {
    const nextOpen = !fields.customizePipeline;
    if (nextOpen && meta.loaded && Object.keys(fields.pluginDrafts).length === 0) {
      onPatch({
        customizePipeline: true,
        ...seedPipelineDrafts(selectedProfile, meta.plugins, meta.schema),
      });
    } else {
      onPatch({ customizePipeline: nextOpen });
    }
  };

  const handleResetToProfile = () => {
    if (!meta.loaded) return;
    onPatch(seedPipelineDrafts(selectedProfile, meta.plugins, meta.schema));
  };

  // Preserve the current value in the select if metadata is still loading or lacks that option.
  const hasCurrentInProfiles =
    fields.pipelineProfile === '' ||
    meta.profiles.some((p) => p.name === fields.pipelineProfile);

  return (
    <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
      <div className="grid-2">
        <label className="field">
          <span className="field-label">Investigation Mode</span>
          <select
            className="select"
            value={fields.investigationMode}
            onChange={(e) => handleModeChange(e.target.value as InvestigationMode)}
          >
            <option value="coinvestigate">coinvestigate (pause for feedback)</option>
            <option value="autonomous">autonomous</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">
            <span>Pipeline Profile</span>
            {meta.loading && <span className="field-hint">loading…</span>}
          </span>
          <select
            className="select"
            value={fields.pipelineProfile}
            disabled={meta.loading && meta.profiles.length === 0}
            onChange={(e) => handleProfileChange(e.target.value, true)}
          >
            <option value="">Default (server pipeline.toml)</option>
            {!hasCurrentInProfiles && (
              <option value={fields.pipelineProfile}>{fields.pipelineProfile}</option>
            )}
            {meta.profiles.map((profile) => (
              <option key={profile.name} value={profile.name}>
                {profile.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedProfile?.description && (
        <div className="text-xs subtle" style={{ marginTop: -8 }}>
          {selectedProfile.description}
        </div>
      )}

      {meta.error && (
        <div className="row-between" style={{ gap: 8 }}>
          <div style={{ flex: 1 }}>
            <ErrorBanner message={`Pipeline discovery unavailable: ${meta.error}`} />
          </div>
          <button type="button" className="btn btn-sm" onClick={meta.reload}>
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      {meta.loaded && meta.schema && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div className="row-between">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0 }}
              onClick={handleToggleCustomize}
              aria-expanded={fields.customizePipeline}
            >
              {fields.customizePipeline ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              Customize Pipeline &amp; Plugins
              <span className="tab-count">{meta.plugins.length}</span>
            </button>

            {fields.customizePipeline && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleResetToProfile}
                title="Reset all pipeline and plugin fields to the selected profile defaults"
              >
                <RotateCcw size={12} /> Reset to profile
              </button>
            )}
          </div>

          {fields.customizePipeline && (
            <div className="stack" style={{ marginTop: 12 }}>
              <div>
                <div className="section-label">Pipeline Settings</div>
                <SchemaFields
                  schema={meta.schema.pipeline_settings_schema}
                  values={fields.pipelineSettingsDraft}
                  defaults={selectedProfile?.config.pipeline as Record<string, unknown> | undefined}
                  onChange={(key, val) =>
                    onPatch({
                      pipelineSettingsDraft: {
                        ...fields.pipelineSettingsDraft,
                        [key]: val,
                      },
                    })
                  }
                />
              </div>

              {meta.plugins.length > 0 && (
                <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div className="section-label" style={{ marginBottom: 0 }}>
                    Plugins ({meta.plugins.length})
                  </div>
                  {meta.plugins.map((plugin) => {
                    const draft = fields.pluginDrafts[plugin.name] ?? {
                      enabled: false,
                      envelope: {},
                      config: {},
                    };
                    const profileEntry = selectedProfile?.config.plugins?.find(
                      (p) => p.name === plugin.name,
                    );
                    return (
                      <PluginConfigCard
                        key={plugin.name}
                        plugin={plugin}
                        draft={draft}
                        profileDefaults={{
                          envelope: profileEntry as unknown as Record<string, unknown> | undefined,
                          config: profileEntry?.config,
                        }}
                        envelopeSchema={meta.schema}
                        onChange={(nextDraft) =>
                          onPatch({
                            pluginDrafts: {
                              ...fields.pluginDrafts,
                              [plugin.name]: nextDraft,
                            },
                          })
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
