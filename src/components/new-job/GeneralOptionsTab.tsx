/**
 * "General" tab inside the Advanced job options panel (M2.2a + mode).
 *
 * Houses job-level settings: Short Title, Max Iterations, Investigation Mode,
 * Scientist Context / Description, and hypothesis tracking toggle.
 */
import type { InvestigationMode } from '../../api/types/jobs';
import type { PipelineMetadataState } from '../../hooks/usePipelineMetadata';
import { seedPipelineDrafts, type AdvancedJobFields } from './jobForm';

export interface GeneralOptionsTabProps {
  fields: AdvancedJobFields;
  pipelineMeta: PipelineMetadataState;
  onPatch: (patch: Partial<AdvancedJobFields>) => void;
}

/** Basic job metadata and investigation mode controls. */
export function GeneralOptionsTab({
  fields,
  pipelineMeta,
  onPatch,
}: GeneralOptionsTabProps) {
  const handleModeChange = (nextMode: InvestigationMode) => {
    const patch: Partial<AdvancedJobFields> = { investigationMode: nextMode };
    if (!fields.profileTouched) {
      // Auto-pair coinvestigate with 'interactive' when available on the server.
      const hasInteractive =
        !pipelineMeta.loaded || pipelineMeta.profiles.some((p) => p.name === 'interactive');
      const nextProfileName = nextMode === 'coinvestigate' && hasInteractive ? 'interactive' : '';
      const nextProfile =
        pipelineMeta.profiles.find((p) => p.name === nextProfileName) ?? null;
      patch.pipelineProfile = nextProfileName;
      patch.customizePipeline = false;
      if (pipelineMeta.loaded) {
        Object.assign(
          patch,
          seedPipelineDrafts(nextProfile, pipelineMeta.plugins, pipelineMeta.schema),
        );
      }
    }
    onPatch(patch);
  };

  return (
    <div className="stack">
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
    </div>
  );
}
