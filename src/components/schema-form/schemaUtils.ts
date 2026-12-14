/**
 * Pure JSON Schema (Pydantic v2) inspection, hint formatting, and coercion helpers.
 *
 * Powers `<SchemaFields />` so the frontend stays completely blind to concrete
 * plugin and pipeline setting definitions while still enforcing server-declared
 * types, enums, and numeric bounds before submission.
 */
import type { JsonSchemaObject, JsonSchemaProperty } from '../../api/types/pipeline';

/** Normalized single-branch property schema after unwrapping Pydantic `anyOf: [T, null]`. */
export interface UnwrappedProperty {
  schema: JsonSchemaProperty;
  nullable: boolean;
}

/**
 * Unwraps Pydantic v2 nullable unions (`anyOf: [{ ... }, { type: "null" }]`) while
 * preserving outer `title`, `description`, and `default` metadata.
 */
export function unwrapSchemaProperty(prop: JsonSchemaProperty): UnwrappedProperty {
  if (!Array.isArray(prop.anyOf) || prop.anyOf.length === 0) {
    return { schema: prop, nullable: prop.type === 'null' };
  }

  const hasNull = prop.anyOf.some((branch) => branch.type === 'null');
  const primary = prop.anyOf.find((branch) => branch.type !== 'null') ?? prop.anyOf[0];

  return {
    nullable: hasNull,
    schema: {
      ...primary,
      title: prop.title ?? primary.title,
      description: prop.description ?? primary.description,
      default: prop.default !== undefined ? prop.default : primary.default,
    },
  };
}

/** Formats a compact human-readable label from `schema.title` or a snake_case property key. */
export function formatPropertyLabel(key: string, prop: JsonSchemaProperty): string {
  if (prop.title) return prop.title;
  return key
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

/** Builds a concise inline constraint hint (e.g. `0–5`, `> 0`, `default 900`) from schema bounds. */
export function formatPropertyHint(
  prop: JsonSchemaProperty,
  inheritedDefault?: unknown,
): string {
  const parts: string[] = [];

  if (prop.minimum != null && prop.maximum != null) {
    parts.push(`${prop.minimum}–${prop.maximum}`);
  } else if (prop.minimum != null) {
    parts.push(`>= ${prop.minimum}`);
  } else if (prop.exclusiveMinimum != null) {
    parts.push(`> ${prop.exclusiveMinimum}`);
  } else if (prop.maximum != null) {
    parts.push(`<= ${prop.maximum}`);
  } else if (prop.exclusiveMaximum != null) {
    parts.push(`< ${prop.exclusiveMaximum}`);
  }

  const effectiveDefault = inheritedDefault !== undefined ? inheritedDefault : prop.default;
  if (
    effectiveDefault !== undefined &&
    effectiveDefault !== null &&
    !Array.isArray(effectiveDefault) &&
    typeof effectiveDefault !== 'object'
  ) {
    parts.push(`default ${String(effectiveDefault)}`);
  }

  return parts.join(' · ');
}

/** Converts an incoming API config object into UI draft values (numbers/objects stringified for inputs). */
export function toSchemaDraft(
  schema: JsonSchemaObject | null | undefined,
  source: Record<string, unknown> | null | undefined,
  excludeKeys?: ReadonlySet<string>,
): Record<string, unknown> {
  const draft: Record<string, unknown> = {};
  if (!schema?.properties || !source) return draft;

  for (const [key, rawProp] of Object.entries(schema.properties)) {
    if (excludeKeys?.has(key)) continue;
    const rawVal = source[key];
    if (rawVal === undefined || rawVal === null) continue;

    const { schema: prop } = unwrapSchemaProperty(rawProp);
    if (prop.type === 'integer' || prop.type === 'number') {
      draft[key] = String(rawVal);
    } else if (prop.type === 'object') {
      draft[key] = typeof rawVal === 'string' ? rawVal : JSON.stringify(rawVal, null, 2);
    } else if (prop.type === 'array' && !prop.items?.enum) {
      draft[key] = Array.isArray(rawVal) ? rawVal.map(String).join(', ') : String(rawVal);
    } else {
      draft[key] = rawVal;
    }
  }
  return draft;
}

/**
 * Validates and coerces a draft dictionary against `schema.properties`, returning
 * an API-ready object containing only populated values. Throws an `Error` with a
 * readable message when a field violates its declared type or numeric bounds.
 */
export function coerceSchemaValues(
  schema: JsonSchemaObject | null | undefined,
  draft: Record<string, unknown>,
  options?: {
    excludeKeys?: ReadonlySet<string>;
    contextLabel?: string;
  },
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!schema?.properties) return out;

  const prefix = options?.contextLabel ? `${options.contextLabel}: ` : '';

  for (const [key, rawProp] of Object.entries(schema.properties)) {
    if (options?.excludeKeys?.has(key)) continue;
    const rawVal = draft[key];
    if (rawVal === undefined || rawVal === null) continue;

    const { schema: prop } = unwrapSchemaProperty(rawProp);
    const label = formatPropertyLabel(key, prop);

    if (prop.type === 'boolean') {
      if (typeof rawVal === 'boolean') {
        out[key] = rawVal;
      }
      continue;
    }

    if (prop.type === 'integer' || prop.type === 'number') {
      const str = String(rawVal).trim();
      if (str === '') continue;
      const num = Number(str);
      if (!Number.isFinite(num)) {
        throw new Error(`${prefix}${label} must be a valid number.`);
      }
      if (prop.type === 'integer' && !Number.isInteger(num)) {
        throw new Error(`${prefix}${label} must be an integer.`);
      }
      if (prop.minimum != null && num < prop.minimum) {
        throw new Error(`${prefix}${label} must be >= ${prop.minimum}.`);
      }
      if (prop.exclusiveMinimum != null && num <= prop.exclusiveMinimum) {
        throw new Error(`${prefix}${label} must be > ${prop.exclusiveMinimum}.`);
      }
      if (prop.maximum != null && num > prop.maximum) {
        throw new Error(`${prefix}${label} must be <= ${prop.maximum}.`);
      }
      if (prop.exclusiveMaximum != null && num >= prop.exclusiveMaximum) {
        throw new Error(`${prefix}${label} must be < ${prop.exclusiveMaximum}.`);
      }
      out[key] = num;
      continue;
    }

    if (prop.type === 'array') {
      if (Array.isArray(rawVal)) {
        if (rawVal.length > 0) out[key] = rawVal;
      } else {
        const items = String(rawVal)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length > 0) out[key] = items;
      }
      continue;
    }

    if (prop.type === 'object') {
      const str = typeof rawVal === 'string' ? rawVal.trim() : '';
      if (!str && typeof rawVal === 'string') continue;
      if (typeof rawVal === 'string') {
        let parsed: unknown;
        try {
          parsed = JSON.parse(str);
        } catch {
          throw new Error(`${prefix}${label} must be valid JSON.`);
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error(`${prefix}${label} must be a JSON object.`);
        }
        out[key] = parsed;
      } else if (typeof rawVal === 'object') {
        out[key] = rawVal;
      }
      continue;
    }

    // String (with or without enum) or fallback scalar
    const str = String(rawVal).trim();
    if (str === '') continue;
    if (Array.isArray(prop.enum) && prop.enum.length > 0 && !prop.enum.includes(str)) {
      throw new Error(`${prefix}${label} must be one of: ${prop.enum.map(String).join(', ')}.`);
    }
    out[key] = str;
  }

  return out;
}
