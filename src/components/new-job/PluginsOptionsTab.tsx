/**
 * "Plugins" tab inside the Advanced job options panel.
 *
 * Iterates dynamically over all plugins returned by `GET /pipeline/plugins` and
 * renders each plugin's `config_schema` and optional `plugin_entry_schema`
 * envelope controls via `<SchemaFields />` without hardcoding any plugin names.
 */
import { useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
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

export interface PluginsOptionsTabProps {
  fields: AdvancedJobFields;
  meta: PipelineMetadataState;
  showHints: boolean;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Single dynamically discovered plugin card driven by `config_schema` and `plugin_entry_schema`. */
function PluginConfigCard({
  plugin,
  draft,
  profileDefaults,
  envelopeSchema,
  showHints,
  onChange,
}: {
  plugin: PipelinePluginDescriptor;
  draft: PluginDraft;
  profileDefaults: {
    envelope?: Record<string, unknown>;
    config?: Record<string, unknown>;
  };
  envelopeSchema: PipelineMetadataState['schema'];
  showHints: boolean;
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
            {showHints && plugin.description && (
              <p className="text-xs muted" style={{ margin: '3px 0 0' }}>
                {plugin.description}
              </p>
            )}
          </div>
        </label>

        {draft.enabled && (
          <div className="stack" style={{ gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            {hasConfigFields ? (
              <SchemaFields
                schema={plugin.config_schema}
                values={draft.config}
                defaults={profileDefaults.config}
                showHints={showHints}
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
                      showHints={showHints}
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

/** Dynamic list of server-discovered lifecycle plugins and their schema-driven configs. */
export function PluginsOptionsTab({
  fields,
  meta,
  showHints,
  onPatch,
}: PluginsOptionsTabProps) {
  const selectedProfile =
    meta.profiles.find((p) => p.name === fields.pipelineProfile) ?? null;

  const handleResetToProfile = () => {
    if (!meta.loaded) return;
    onPatch({
      customizePipeline: false,
      ...seedPipelineDrafts(selectedProfile, meta.plugins, meta.schema),
    });
  };

  if (meta.error) {
    return (
      <div className="row-between" style={{ gap: 8 }}>
        <div style={{ flex: 1 }}>
          <ErrorBanner message={`Plugin discovery unavailable: ${meta.error}`} />
        </div>
        <button type="button" className="btn btn-sm" onClick={meta.reload}>
          <RefreshCw size={12} /> Retry
        </button>
      </div>
    );
  }

  if (meta.loading && !meta.loaded) {
    return <div className="text-xs muted">Loading available plugins…</div>;
  }

  if (meta.plugins.length === 0) {
    return (
      <div className="text-xs muted">
        No API-configurable lifecycle plugins reported by the server.
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row-between">
        <span className="text-xs muted">
          {selectedProfile
            ? `Pre-populated from profile "${selectedProfile.label}"`
            : 'Server default profile'}
        </span>
        {fields.customizePipeline && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleResetToProfile}
            title="Reset pipeline and plugin settings to the selected profile defaults"
          >
            <RotateCcw size={12} /> Reset to profile
          </button>
        )}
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
            showHints={showHints}
            onChange={(nextDraft) =>
              onPatch({
                customizePipeline: true,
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
  );
}
