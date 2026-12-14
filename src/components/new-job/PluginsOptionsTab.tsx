/**
 * "Plugins" tab inside the Advanced job options panel.
 *
 * Iterates dynamically over all plugins returned by `GET /pipeline/plugins` and
 * renders a `<PluginConfigCard />` for each without hardcoding any plugin names.
 */
import { RotateCcw } from 'lucide-react';
import type { PipelineProfileInfo } from '../../api/types/pipeline';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import type { AdvancedJobFields } from './jobForm';
import { PluginConfigCard } from './PluginConfigCard';

export interface PluginsOptionsTabProps {
  fields: AdvancedJobFields;
  meta: PipelineMetadataState;
  selectedProfile: PipelineProfileInfo | null;
  onResetToProfile: () => void;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Dynamic list of server-discovered lifecycle plugins and their schema-driven configs. */
export function PluginsOptionsTab({
  fields,
  meta,
  selectedProfile,
  onResetToProfile,
  onPatch,
}: PluginsOptionsTabProps) {
  if (meta.loading && !meta.loaded) {
    return <div className="text-xs muted">Loading available plugins…</div>;
  }

  if (meta.error && !meta.loaded) {
    return null;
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
            onClick={onResetToProfile}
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
