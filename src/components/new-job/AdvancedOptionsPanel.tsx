/**
 * Collapsible `Advanced` panel containing basic optional job fields (M2.2a).
 *
 * Includes only `short_title`, `max_iterations`, `description`, and
 * `use_hypotheses` — mode/profile, pipeline overrides, and crystallography
 * fields are intentionally omitted.
 */
import type { BasicAdvancedFields } from './jobForm';

export interface AdvancedOptionsPanelProps {
  fields: BasicAdvancedFields;
  onPatch: (patch: Partial<BasicAdvancedFields>) => void;
}

/** Expanded card rendering the basic optional `POST /api/v1/jobs` fields. */
export function AdvancedOptionsPanel({ fields, onPatch }: AdvancedOptionsPanelProps) {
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
    </div>
  );
}
