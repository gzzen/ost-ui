/**
 * Tabbed `Advanced` options panel for the New Job entry page.
 *
 * Splits secondary configuration into three focused tabs (`General`, `Pipeline`,
 * `Plugins`), lifts shared profile resolution, reset-to-profile, and discovery
 * error/retry handling, and scopes `.field-hint` visibility via `data-hints`.
 */
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { ErrorBanner } from '../ui';
import { GeneralOptionsTab } from './GeneralOptionsTab';
import { seedPipelineDrafts, type AdvancedJobFields } from './jobForm';
import { PipelineOptionsTab } from './PipelineOptionsTab';
import { PluginsOptionsTab } from './PluginsOptionsTab';

/** Tab identifiers inside the collapsible `Advanced` card. */
export type AdvancedTabId = 'general' | 'pipeline' | 'plugins';

export interface AdvancedOptionsPanelProps {
  fields: AdvancedJobFields;
  pipelineMeta: PipelineMetadataState;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Tabbed card hosting General, Pipeline, and Plugins configuration sections. */
export function AdvancedOptionsPanel({
  fields,
  pipelineMeta,
  onPatch,
}: AdvancedOptionsPanelProps) {
  const [activeTab, setActiveTab] = useState<AdvancedTabId>('general');
  const [showHints, setShowHints] = useState(false);

  const selectedProfile =
    pipelineMeta.profiles.find((p) => p.name === fields.pipelineProfile) ?? null;

  const handleResetToProfile = () => {
    if (!pipelineMeta.loaded) return;
    onPatch({
      customizePipeline: false,
      ...seedPipelineDrafts(selectedProfile, pipelineMeta.plugins, pipelineMeta.schema),
    });
  };

  const enabledPluginsCount = pipelineMeta.plugins.filter(
    (p) => fields.pluginDrafts[p.name]?.enabled,
  ).length;

  const isSchemaTab = activeTab === 'pipeline' || activeTab === 'plugins';

  return (
    <div className="card">
      <div
        className="tabs"
        role="tablist"
        aria-label="Advanced job options"
        style={{ marginBottom: 0, padding: '0 16px' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'general'}
          className={`tab ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          General
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pipeline'}
          className={`tab ${activeTab === 'pipeline' ? 'active' : ''}`}
          onClick={() => setActiveTab('pipeline')}
        >
          Pipeline
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'plugins'}
          className={`tab ${activeTab === 'plugins' ? 'active' : ''}`}
          onClick={() => setActiveTab('plugins')}
        >
          Plugins
          {pipelineMeta.loaded && (
            <span className="tab-count">
              {enabledPluginsCount}/{pipelineMeta.plugins.length}
            </span>
          )}
        </button>

        {isSchemaTab && (
          <button
            type="button"
            role="switch"
            aria-checked={showHints}
            className="switch-btn"
            style={{ marginLeft: 'auto' }}
            onClick={() => setShowHints((v) => !v)}
            title="Show or hide range hints and help text"
          >
            <span>Hints</span>
            <span className={`switch-track ${showHints ? 'on' : ''}`}>
              <span className="switch-thumb" />
            </span>
          </button>
        )}
      </div>

      <div className="card-pad stack" data-hints={isSchemaTab && !showHints ? 'off' : 'on'}>
        {isSchemaTab && pipelineMeta.error && (
          <div className="row-between" style={{ gap: 8 }}>
            <div style={{ flex: 1 }}>
              <ErrorBanner message={`Pipeline discovery unavailable: ${pipelineMeta.error}`} />
            </div>
            <button type="button" className="btn btn-sm" onClick={pipelineMeta.reload}>
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        )}

        {activeTab === 'general' && (
          <GeneralOptionsTab
            fields={fields}
            pipelineMeta={pipelineMeta}
            onPatch={onPatch}
          />
        )}
        {activeTab === 'pipeline' && (
          <PipelineOptionsTab
            fields={fields}
            meta={pipelineMeta}
            selectedProfile={selectedProfile}
            onResetToProfile={handleResetToProfile}
            onPatch={onPatch}
          />
        )}
        {activeTab === 'plugins' && (
          <PluginsOptionsTab
            fields={fields}
            meta={pipelineMeta}
            selectedProfile={selectedProfile}
            onResetToProfile={handleResetToProfile}
            onPatch={onPatch}
          />
        )}
      </div>
    </div>
  );
}
