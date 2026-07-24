import { z } from 'zod';
import { FieldType } from '../shared/field-types';
import { required, nonNegativeNumber } from '../shared/primitives';

/**
 * parentIncome is left unwrapped — whether it's required at all depends on
 * dependency status (the `parentIncome` rule), which is enforced by the
 * top-level cross-section refinement in fafsa-application.schema.ts. The
 * non-negative check (the `income` rule) still applies here whenever a
 * value is present, for both fields.
 */
export const incomeSchema = z.object({
  studentIncome: required(
    nonNegativeNumber(FieldType.STUDENT_INCOME),
    FieldType.STUDENT_INCOME,
  ),
  parentIncome: nonNegativeNumber(FieldType.PARENT_INCOME),
});

export const incomeDraftSchema = incomeSchema.partial();
