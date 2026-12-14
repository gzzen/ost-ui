/**
 * Collapsible `Advanced` panel for the "+ New Jobs" entry page (M2.2a + schema-driven pipeline).
 *
 * Houses basic optional fields (`short_title`, `max_iterations`, `description`,
 * `use_hypotheses`) plus the server-driven `PipelineSection` discovered from
 * `/pipeline/profiles`, `/pipeline/plugins`, and `/pipeline/schema`.
 */
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import type { AdvancedJobFields } from './jobForm';
import { PipelineSection } from './PipelineSection';

export interface AdvancedOptionsPanelProps {
  fields: AdvancedJobFields;
  pipelineMeta: PipelineMetadataState;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Expanded card rendering basic optional fields and dynamic pipeline/plugin controls. */
export function AdvancedOptionsPanel({
  fields,
  pipelineMeta,
  onPatch,
}: AdvancedOptionsPanelProps) {
  return (
    <div className="card card-pad stack">
      <div className="grid-2">
        <label className="field">
          <span className="field-label">
            Short Title <span className="field-hint">max 100</span>
          </span>
          <input
            type="text"
            className="input"
            maxLength={100}
            placeholder="Optional display label"
            value={fields.shortTitle}
            onChange={(e) => onPatch({ shortTitle: e.target.value })}
          />
        </label>

        <label className="field">
          <span className="field-label">Max Iterations</span>
          <input
            type="number"
            className="input"
            min={1}
            placeholder="Default (min 5, admin cap)"
            value={fields.maxIterations}
            onChange={(e) => onPatch({ maxIterations: e.target.value })}
          />
        </label>
      </div>

      <label className="field">
        <span className="field-label">Scientist Context / Description</span>
        <textarea
          className="textarea"
          style={{ minHeight: 60 }}
          placeholder="Optional experimental notes, constraints, or background context"
          value={fields.description}
          onChange={(e) => onPatch({ description: e.target.value })}
        />
      </label>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={fields.useHypotheses}
          onChange={(e) => onPatch({ useHypotheses: e.target.checked })}
        />
        <span>
          Enable hypothesis tracking tools (<span className="mono text-xs">use_hypotheses</span>)
        </span>
      </label>

      <PipelineSection fields={fields} meta={pipelineMeta} onPatch={onPatch} />
    </div>
  );
}
