import { z } from 'zod';
import { FieldType } from '../shared/field-types';
import { personName, ssn } from '../shared/primitives';

/**
 * None of these are wrapped in `required()` — format is still checked
 * when a value is present, but whether these fields are *required at all*
 * depends on marital status, which this section schema has no visibility
 * into. That conditional requiredness (the `spouse` rule) is enforced by
 * the top-level cross-section refinement in fafsa-application.schema.ts.
 */
export const spouseSchema = z.object({
  firstName: personName(FieldType.SPOUSE_FIRST_NAME),
  lastName: personName(FieldType.SPOUSE_LAST_NAME),
  ssn: ssn(FieldType.SPOUSE_SSN),
});

export const spouseDraftSchema = spouseSchema.partial();
