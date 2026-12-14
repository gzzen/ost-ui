/**
 * Tabbed `Advanced` options panel for the New Job entry page.
 *
 * Splits secondary configuration into three focused tabs:
 * - `General`: short title, max iterations, investigation mode, context, hypotheses
 * - `Pipeline`: dynamic profile selector + schema-driven pipeline settings
 * - `Plugins`: dynamic server-discovered plugin cards and config schemas
 *
 * Toggles `.field-hint` visibility on the Pipeline and Plugins tabs via a single
 * `data-hints="on" | "off"` attribute (off by default), avoiding prop-drilling.
 */
import { useState } from 'react';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { GeneralOptionsTab } from './GeneralOptionsTab';
import type { AdvancedJobFields } from './jobForm';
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

  const enabledPluginsCount = pipelineMeta.plugins.filter(
    (p) => fields.pluginDrafts[p.name]?.enabled,
  ).length;

  const usesHintsSwitch = activeTab === 'pipeline' || activeTab === 'plugins';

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

        {usesHintsSwitch && (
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

      <div className="card-pad" data-hints={usesHintsSwitch && !showHints ? 'off' : 'on'}>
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
            onPatch={onPatch}
          />
        )}
        {activeTab === 'plugins' && (
          <PluginsOptionsTab
            fields={fields}
            meta={pipelineMeta}
            onPatch={onPatch}
          />
        )}
      </div>
    </div>
  );
}
