/**
 * "Pipeline" tab inside the Advanced job options panel.
 *
 * Renders the server-discovered Pipeline Profile dropdown (`GET /pipeline/profiles`)
 * and dynamic pipeline guardrail settings (`pipeline_settings_schema` from
 * `GET /pipeline/schema`). Any field edit automatically flags `customizePipeline`.
 */
import { RefreshCw, RotateCcw } from 'lucide-react';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { SchemaFields } from '../schema-form';
import { ErrorBanner } from '../ui';
import { seedPipelineDrafts, type AdvancedJobFields } from './jobForm';

export interface PipelineOptionsTabProps {
  fields: AdvancedJobFields;
  meta: PipelineMetadataState;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Dynamic Pipeline Profile picker and schema-driven `pipeline_config.pipeline` settings. */
export function PipelineOptionsTab({ fields, meta, onPatch }: PipelineOptionsTabProps) {
  const selectedProfile =
    meta.profiles.find((p) => p.name === fields.pipelineProfile) ?? null;

  const handleProfileChange = (nextProfileName: string) => {
    const nextProfile = meta.profiles.find((p) => p.name === nextProfileName) ?? null;
    const seeded = meta.loaded
      ? seedPipelineDrafts(nextProfile, meta.plugins, meta.schema)
      : {};
    onPatch({
      pipelineProfile: nextProfileName,
      profileTouched: true,
      customizePipeline: false,
      ...seeded,
    });
  };

  const handleResetToProfile = () => {
    if (!meta.loaded) return;
    onPatch({
      customizePipeline: false,
      ...seedPipelineDrafts(selectedProfile, meta.plugins, meta.schema),
    });
  };

  const hasCurrentInProfiles =
    fields.pipelineProfile === '' ||
    meta.profiles.some((p) => p.name === fields.pipelineProfile);

  return (
    <div className="stack">
      <label className="field">
        <span className="field-label">
          <span>Pipeline Profile</span>
          {meta.loading && <span className="field-hint">loading…</span>}
        </span>
        <select
          className="select"
          value={fields.pipelineProfile}
          disabled={meta.loading && meta.profiles.length === 0}
          onChange={(e) => handleProfileChange(e.target.value)}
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
        {selectedProfile?.description && (
          <span className="field-hint">{selectedProfile.description}</span>
        )}
      </label>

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

      {meta.loading && !meta.loaded && (
        <div className="text-xs muted">Loading pipeline settings schema…</div>
      )}

      {meta.loaded && meta.schema && (
        <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div className="row-between">
            <div className="row" style={{ gap: 8 }}>
              <span className="section-label" style={{ marginBottom: 0 }}>
                Pipeline Settings
              </span>
              {fields.customizePipeline && (
                <span className="badge badge-info">customized</span>
              )}
            </div>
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

          <SchemaFields
            schema={meta.schema.pipeline_settings_schema}
            values={fields.pipelineSettingsDraft}
            defaults={selectedProfile?.config.pipeline as Record<string, unknown> | undefined}
            onChange={(key, val) =>
              onPatch({
                customizePipeline: true,
                pipelineSettingsDraft: {
                  ...fields.pipelineSettingsDraft,
                  [key]: val,
                },
              })
            }
          />
        </div>
      )}
    </div>
  );
}
