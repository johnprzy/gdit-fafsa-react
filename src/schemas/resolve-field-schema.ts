import { z } from 'zod';
import {
  fafsaApplicationSchema,
  CONDITIONAL_REQUIREMENTS,
} from './fafsa-application.schema';
import type { FafsaApplicationDraft } from './fafsa-application.schema';
import { FafsaErrorCode } from './shared/error-codes';
import type { FafsaPath } from '../types/fafsa-path';

const CONDITIONAL_REQUIREMENTS_BY_PATH = new Map(
  CONDITIONAL_REQUIREMENTS.map((rule) => [rule.path.join('.'), rule]),
);

export interface FieldSchemaInfo {
  schema: z.ZodType;
  required: boolean;
}

function splitPath(keypath: FafsaPath): [string, string | undefined] {
  const [section, leaf] = keypath.split('.');
  return [section, leaf];
}

/**
 * Section fields are wrapped (`.prefault()`, `.optional()`, etc. — see
 * fafsa-application.schema.ts) around the underlying `z.object()`. Peel
 * those off so `.shape` can be indexed by leaf key.
 */
function unwrapToObjectSchema(schema: z.ZodType): z.ZodObject {
  let current = schema;
  while (!(current instanceof z.ZodObject)) {
    if (typeof (current as { unwrap?: unknown }).unwrap !== 'function') {
      throw new Error(
        'Expected an object schema, found a schema with no way to unwrap to one.',
      );
    }
    current = (current as unknown as { unwrap: () => z.ZodType }).unwrap();
  }
  return current;
}

/**
 * `required()` in shared/primitives.ts is a business rule layered on top of
 * zod's own leaf types (always `.nullish()`) via a `superRefine` that fires
 * a REQUIRED-coded issue on a blank value — so requiredness can't be read
 * off zod's native optional/nullable wrappers, only observed by probing the
 * schema. `null`, not `undefined`, is the probe: an unconditionally-required
 * field in the draft schema is further wrapped in an outer `.optional()`,
 * which would swallow an `undefined` probe before it reached the inner
 * `required()` check, but passes `null` through unchanged.
 */
function isRequired(schema: z.ZodType): boolean {
  const result = schema.safeParse(null);
  if (result.success) return false;
  return result.error.issues.some(
    (issue) =>
      (issue as { params?: { code?: string } }).params?.code ===
      FafsaErrorCode.REQUIRED,
  );
}

/**
 * Resolves a form keypath to its zod schema node and whether that field is
 * required, so field components can render a "Required" hint without each
 * one hardcoding its own notion of requiredness.
 *
 * Only covers fields whose requiredness is a static property of the schema.
 * Conditionally-required fields (spouse info, parent income) are enforced by
 * a cross-section refinement keyed on other fields' current values (see
 * `crossSectionRules` in fafsa-application.schema.ts), not by the field's
 * own schema node — those always resolve to `required: false` here.
 */
export function resolveFieldSchema(keypath: FafsaPath): FieldSchemaInfo {
  // TODO: Doesn't work for depths greater than 2 (studentInfo -> level 1, firstName -> level 2)
  const [sectionKey, leafKey] = splitPath(keypath);
  const rootShape = fafsaApplicationSchema.shape as Record<string, z.ZodType>;
  const sectionSchema = rootShape[sectionKey];
  if (sectionSchema === undefined) {
    throw new Error(`No schema found for keypath "${keypath}".`);
  }

  if (leafKey === undefined) {
    return { schema: sectionSchema, required: isRequired(sectionSchema) };
  }

  const sectionObject = unwrapToObjectSchema(sectionSchema);
  const leafSchema = (sectionObject.shape as Record<string, z.ZodType>)[
    leafKey
  ];
  if (leafSchema === undefined) {
    throw new Error(`No schema found for keypath "${keypath}".`);
  }

  return { schema: leafSchema, required: isRequired(leafSchema) };
}

/**
 * Extends `resolveFieldSchema`'s static requiredness with the
 * conditionally-required fields (spouse info, parent income), whose
 * requiredness depends on the current form data (`maritalStatus`/
 * `dependencyStatus`) rather than being fixed on the field's own schema
 * node. Reads from the same `CONDITIONAL_REQUIREMENTS` table
 * `crossSectionRules` validates against (see fafsa-application.schema.ts),
 * so a "Required" hint can never disagree with the error that would
 * actually fire on submit.
 */
export function isFieldRequired(
  keypath: FafsaPath,
  data: FafsaApplicationDraft,
): boolean {
  if (resolveFieldSchema(keypath).required) return true;
  return CONDITIONAL_REQUIREMENTS_BY_PATH.get(keypath)?.when(data) ?? false;
}
