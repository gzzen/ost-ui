/**
 * Schema-driven configuration card for a single server-discovered pipeline plugin.
 *
 * Renders the plugin enable toggle, hook badges, description (`.field-hint`),
 * plugin-specific config fields (`plugin.config_schema`), and collapsible
 * execution envelope options (`plugin_entry_schema`).
 */
import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { PipelinePluginDescriptor } from '../../api/types/pipeline';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { SchemaFields } from '../schema-form';
import { PLUGIN_ENVELOPE_EXCLUDED_KEYS, type PluginDraft } from './jobForm';

export interface PluginConfigCardProps {
  plugin: PipelinePluginDescriptor;
  draft: PluginDraft;
  profileDefaults: {
    envelope?: Record<string, unknown>;
    config?: Record<string, unknown>;
  };
  envelopeSchema: PipelineMetadataState['schema'];
  onChange: (next: PluginDraft) => void;
}

/** Single dynamically discovered plugin card driven by `config_schema` and `plugin_entry_schema`. */
export function PluginConfigCard({
  plugin,
  draft,
  profileDefaults,
  envelopeSchema,
  onChange,
}: PluginConfigCardProps) {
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
        <label className="checkbox-row" style={{ alignItems: 'flex-start' }} title={plugin.description}>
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
              <p className="text-xs muted field-hint" style={{ margin: '3px 0 0' }}>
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
