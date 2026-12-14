/**
 * Generic JSON Schema field renderer (Pydantic v2 compatible).
 *
 * Dynamically renders form controls directly from `schema.properties` without
 * hardcoding any domain or plugin field names:
 * - `enum` -> `<select>`
 * - `boolean` -> checkbox toggle
 * - `integer` / `number` -> bounded `<input type="number">`
 * - `array` of `enum` -> multi-select toggle pills (e.g. lifecycle hooks)
 * - `string` -> `<input type="text">`
 * - `object` -> JSON `<textarea>`
 */
import type { JsonSchemaObject, JsonSchemaProperty } from '../../api/types/pipeline';
import {
  formatPropertyHint,
  formatPropertyLabel,
  unwrapSchemaProperty,
} from './schemaUtils';

export interface SchemaFieldsProps {
  /** JSON Schema object whose `properties` define the fields to render. */
  schema: JsonSchemaObject | null | undefined;
  /** Current draft values keyed by property name. */
  values: Record<string, unknown>;
  /** Optional inherited default values (e.g. from a selected profile) shown inside controls. */
  defaults?: Record<string, unknown>;
  /** Property names handled externally by the parent component (e.g. `name`, `enabled`, `config`). */
  excludeKeys?: ReadonlySet<string>;
  /** When false, hides gray range hints and inline descriptions (hover tooltips remain). Defaults to true. */
  showHints?: boolean;
  /** Called whenever a single property value changes (`undefined` clears an override). */
  onChange: (key: string, nextValue: unknown) => void;
}

/** Renders a single JSON Schema property using the matching OpenScientist input primitive. */
function SchemaPropertyField({
  propKey,
  rawProp,
  value,
  inheritedDefault,
  showHints,
  onChange,
}: {
  propKey: string;
  rawProp: JsonSchemaProperty;
  value: unknown;
  inheritedDefault: unknown;
  showHints: boolean;
  onChange: (nextValue: unknown) => void;
}) {
  const { schema: prop } = unwrapSchemaProperty(rawProp);
  const label = formatPropertyLabel(propKey, prop);
  const rangeHint = formatPropertyHint(prop);
  const effectiveDefault = inheritedDefault !== undefined ? inheritedDefault : prop.default;

  // 1. Boolean -> checkbox toggle
  if (prop.type === 'boolean') {
    const checked = typeof value === 'boolean' ? value : Boolean(effectiveDefault);
    return (
      <div className="field" style={{ justifyContent: 'center' }}>
        <label className="checkbox-row" title={prop.description}>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span className="text-xs" style={{ fontWeight: 500 }}>
            {label}
          </span>
        </label>
        {showHints && prop.description && (
          <span className="field-hint">{prop.description}</span>
        )}
      </div>
    );
  }

  // 2. Array of enum strings (e.g. lifecycle `hooks`) -> toggle pill group
  if (prop.type === 'array' && Array.isArray(prop.items?.enum) && prop.items.enum.length > 0) {
    const enumOptions = prop.items.enum.map(String);
    const selected = Array.isArray(value) ? value.map(String) : [];
    const fallbackList = Array.isArray(effectiveDefault) ? effectiveDefault.map(String) : [];

    const toggleOption = (opt: string) => {
      const base = selected.length > 0 ? selected : fallbackList;
      const next = base.includes(opt) ? base.filter((v) => v !== opt) : [...base, opt];
      onChange(next.length > 0 ? next : undefined);
    };

    const activeSet = new Set(selected.length > 0 ? selected : fallbackList);

    return (
      <div className="field" style={{ gridColumn: '1 / -1' }}>
        <span className="field-label">
          <span>{label}</span>
          {showHints && selected.length === 0 && fallbackList.length > 0 && (
            <span className="field-hint">inherited</span>
          )}
        </span>
        <div className="pill-group">
          {enumOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`pill mono ${activeSet.has(opt) ? 'active' : ''}`}
              onClick={() => toggleOption(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
        {showHints && prop.description && (
          <span className="field-hint">{prop.description}</span>
        )}
      </div>
    );
  }

  // 3. Enum -> select dropdown displaying the active or effective default value cleanly
  if (Array.isArray(prop.enum) && prop.enum.length > 0) {
    const enumStrings = prop.enum.map(String);
    const defaultStr = effectiveDefault != null ? String(effectiveDefault) : '';
    const hasValidDefault = defaultStr !== '' && enumStrings.includes(defaultStr);
    const strVal = value != null ? String(value) : hasValidDefault ? defaultStr : '';

    return (
      <label className="field" title={prop.description}>
        <span className="field-label">
          <span>{label}</span>
          {showHints && rangeHint && <span className="field-hint">{rangeHint}</span>}
        </span>
        <select
          className="select select-sm"
          value={strVal}
          onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        >
          {!hasValidDefault && <option value="">—</option>}
          {enumStrings.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        {showHints && prop.description && (
          <span className="field-hint">{prop.description}</span>
        )}
      </label>
    );
  }

  // 4. Integer / Number -> bounded numeric input with raw default number as placeholder
  if (prop.type === 'integer' || prop.type === 'number') {
    const strVal = value != null ? String(value) : '';
    const placeholder = effectiveDefault != null ? String(effectiveDefault) : '';

    return (
      <label className="field" title={prop.description}>
        <span className="field-label">
          <span>{label}</span>
          {showHints && rangeHint && <span className="field-hint">{rangeHint}</span>}
        </span>
        <input
          type="number"
          className="input input-sm mono"
          step={prop.type === 'integer' ? 1 : 'any'}
          min={prop.minimum ?? (prop.exclusiveMinimum != null ? prop.exclusiveMinimum : undefined)}
          max={prop.maximum ?? (prop.exclusiveMaximum != null ? prop.exclusiveMaximum : undefined)}
          placeholder={placeholder}
          value={strVal}
          onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        />
        {showHints && prop.description && (
          <span className="field-hint">{prop.description}</span>
        )}
      </label>
    );
  }

  // 5. Nested object -> compact JSON textarea
  if (prop.type === 'object') {
    const strVal =
      typeof value === 'string'
        ? value
        : value != null
          ? JSON.stringify(value, null, 2)
          : '';
    return (
      <label className="field" style={{ gridColumn: '1 / -1' }} title={prop.description}>
        <span className="field-label">
          <span>{label}</span>
          {showHints && <span className="field-hint">JSON object</span>}
        </span>
        <textarea
          className="textarea mono text-xs"
          style={{ minHeight: 72 }}
          placeholder="{}"
          value={strVal}
          onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        />
        {showHints && prop.description && (
          <span className="field-hint">{prop.description}</span>
        )}
      </label>
    );
  }

  // 6. String or comma-separated free array -> text input with raw default value
  const strVal = value != null ? String(value) : '';
  const placeholder =
    prop.type === 'array'
      ? 'comma-separated'
      : effectiveDefault != null
        ? String(effectiveDefault)
        : '';

  return (
    <label className="field" title={prop.description}>
      <span className="field-label">
        <span>{label}</span>
        {showHints && rangeHint && <span className="field-hint">{rangeHint}</span>}
      </span>
      <input
        type="text"
        className="input input-sm mono"
        placeholder={placeholder}
        value={strVal}
        onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
      />
      {showHints && prop.description && (
        <span className="field-hint">{prop.description}</span>
      )}
    </label>
  );
}

/** Renders all non-excluded properties of a JSON Schema object in a 2-column responsive grid. */
export function SchemaFields({
  schema,
  values,
  defaults,
  excludeKeys,
  showHints = true,
  onChange,
}: SchemaFieldsProps) {
  if (!schema?.properties) return null;

  const entries = Object.entries(schema.properties).filter(
    ([key]) => !excludeKeys?.has(key),
  );
  if (entries.length === 0) return null;

  return (
    <div className="grid-2">
      {entries.map(([key, rawProp]) => (
        <SchemaPropertyField
          key={key}
          propKey={key}
          rawProp={rawProp}
          value={values[key]}
          inheritedDefault={defaults?.[key]}
          showHints={showHints}
          onChange={(nextVal) => onChange(key, nextVal)}
        />
      ))}
    </div>
  );
}
