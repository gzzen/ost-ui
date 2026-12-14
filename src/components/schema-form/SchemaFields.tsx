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
 *
 * All range constraints and field descriptions render with `.field-hint` so an
 * ancestor `[data-hints='off']` container can hide them cleanly via CSS.
 */
import type { ReactNode } from 'react';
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
  /** Called whenever a single property value changes (`undefined` clears an override). */
  onChange: (key: string, nextValue: unknown) => void;
}

/** Shared label + optional right-side hint + optional gray description chrome for schema fields. */
function FieldShell({
  label,
  hint,
  description,
  fullWidth = false,
  asDiv = false,
  children,
}: {
  label: string;
  hint?: string;
  description?: string;
  fullWidth?: boolean;
  asDiv?: boolean;
  children: ReactNode;
}) {
  const content = (
    <>
      <span className="field-label">
        <span>{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </span>
      {children}
      {description && <span className="field-hint">{description}</span>}
    </>
  );

  const style = fullWidth ? { gridColumn: '1 / -1' } : undefined;
  if (asDiv) {
    return (
      <div className="field" style={style} title={description}>
        {content}
      </div>
    );
  }
  return (
    <label className="field" style={style} title={description}>
      {content}
    </label>
  );
}

/** Renders a single JSON Schema property using the matching OpenScientist input primitive. */
function SchemaPropertyField({
  propKey,
  rawProp,
  value,
  inheritedDefault,
  onChange,
}: {
  propKey: string;
  rawProp: JsonSchemaProperty;
  value: unknown;
  inheritedDefault: unknown;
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
        {prop.description && <span className="field-hint">{prop.description}</span>}
      </div>
    );
  }

  // 2. Array of enum strings (e.g. lifecycle `hooks`) -> toggle pill group
  if (prop.type === 'array' && Array.isArray(prop.items?.enum) && prop.items.enum.length > 0) {
    const enumOptions = prop.items.enum.map(String);
    const selected = Array.isArray(value) ? value.map(String) : [];
    const fallbackList = Array.isArray(effectiveDefault) ? effectiveDefault.map(String) : [];
    const activeSet = new Set(selected.length > 0 ? selected : fallbackList);

    const toggleOption = (opt: string) => {
      const base = selected.length > 0 ? selected : fallbackList;
      const next = base.includes(opt) ? base.filter((v) => v !== opt) : [...base, opt];
      onChange(next.length > 0 ? next : undefined);
    };

    return (
      <FieldShell
        label={label}
        hint={selected.length === 0 && fallbackList.length > 0 ? 'inherited' : undefined}
        description={prop.description}
        fullWidth
        asDiv
      >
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
      </FieldShell>
    );
  }

  // 3. Enum -> select dropdown displaying active or effective default value cleanly
  if (Array.isArray(prop.enum) && prop.enum.length > 0) {
    const enumStrings = prop.enum.map(String);
    const defaultStr = effectiveDefault != null ? String(effectiveDefault) : '';
    const hasValidDefault = defaultStr !== '' && enumStrings.includes(defaultStr);
    const strVal = value != null ? String(value) : hasValidDefault ? defaultStr : '';

    return (
      <FieldShell label={label} hint={rangeHint} description={prop.description}>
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
      </FieldShell>
    );
  }

  // 4. Integer / Number -> bounded numeric input with raw default number as placeholder
  if (prop.type === 'integer' || prop.type === 'number') {
    const strVal = value != null ? String(value) : '';
    const placeholder = effectiveDefault != null ? String(effectiveDefault) : '';

    return (
      <FieldShell label={label} hint={rangeHint} description={prop.description}>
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
      </FieldShell>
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
      <FieldShell label={label} hint="JSON object" description={prop.description} fullWidth>
        <textarea
          className="textarea mono text-xs"
          style={{ minHeight: 72 }}
          placeholder="{}"
          value={strVal}
          onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        />
      </FieldShell>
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
    <FieldShell label={label} hint={rangeHint} description={prop.description}>
      <input
        type="text"
        className="input input-sm mono"
        placeholder={placeholder}
        value={strVal}
        onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
      />
    </FieldShell>
  );
}

/** Renders all non-excluded properties of a JSON Schema object in a 2-column responsive grid. */
export function SchemaFields({
  schema,
  values,
  defaults,
  excludeKeys,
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
          onChange={(nextVal) => onChange(key, nextVal)}
        />
      ))}
    </div>
  );
}
