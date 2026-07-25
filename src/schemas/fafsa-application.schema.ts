import { z } from 'zod';
import { FafsaErrorCode } from './shared/error-codes';
import { FieldType } from './shared/field-types';
import { ERROR_MESSAGES } from './shared/error-messages';
import { usStateSchema } from './shared/us-states';
import { required, isBlank } from './shared/primitives';
import {
  DEPENDENCY_STATUS_VALUES,
  MARITAL_STATUS_VALUES,
  type DependencyStatusValue,
  type MaritalStatusValue,
} from './shared/status-options';
import {
  studentInfoSchema,
  studentInfoDraftSchema,
} from './sections/student-info.schema';
import { spouseSchema, spouseDraftSchema } from './sections/spouse.schema';
import {
  householdSchema,
  householdDraftSchema,
} from './sections/household.schema';
import { incomeSchema, incomeDraftSchema } from './sections/income.schema';

const dependencyStatusSchema = required(
  z.enum(DEPENDENCY_STATUS_VALUES).nullish(),
  FieldType.DEPENDENCY_STATUS,
);

const maritalStatusSchema = required(
  z.enum(MARITAL_STATUS_VALUES).nullish(),
  FieldType.MARITAL_STATUS,
);

/**
 * `.prefault({})`, not `.default({})`, on the three unconditionally-
 * required object sections — an untouched section is `undefined` at
 * submit time, and without this `z.object()` rejects it with one opaque
 * "expected object" issue at the section's own path, never descending
 * into fields to produce per-field REQUIRED errors. `.prefault()`
 * substitutes `{}` and *still validates it* (unlike `.default()`, which
 * would skip validation), so it immediately fails each field's own
 * `required()` check instead. The `as` casts exist only because
 * `.prefault()` expects an already-valid value — `{}` deliberately isn't
 * one, since the point is for it to fail.
 */
const fafsaApplicationBaseSchema = z.object({
  studentInfo: studentInfoSchema.prefault(
    {} as z.infer<typeof studentInfoSchema>,
  ),
  dependencyStatus: dependencyStatusSchema,
  maritalStatus: maritalStatusSchema,
  spouse: spouseSchema.optional(),
  household: householdSchema.prefault({} as z.infer<typeof householdSchema>),
  income: incomeSchema.prefault({} as z.infer<typeof incomeSchema>),
  stateOfResidence: usStateSchema,
});

const fafsaApplicationDraftBaseSchema = z.object({
  studentInfo: studentInfoDraftSchema.optional(),
  dependencyStatus: dependencyStatusSchema.optional(),
  maritalStatus: maritalStatusSchema.optional(),
  spouse: spouseDraftSchema.optional(),
  household: householdDraftSchema.optional(),
  income: incomeDraftSchema.optional(),
  stateOfResidence: usStateSchema.optional(),
});

type CrossSectionInput = {
  dependencyStatus?: DependencyStatusValue;
  maritalStatus?: MaritalStatusValue;
  spouse?: { firstName?: string; lastName?: string; ssn?: string };
  income?: { parentIncome?: number };
};

/**
 * Single source of truth for every conditionally-required field —
 * `crossSectionRules` below fires each one's REQUIRED-flavored issue off
 * this same table, and `resolveFieldSchema`'s dynamic check
 * (`isFieldRequired`) reads it too, so a "Required" hint in the UI can
 * never disagree with the error that would actually fire on submit.
 */
export const CONDITIONAL_REQUIREMENTS: ReadonlyArray<{
  path: readonly [string, string];
  fieldType: FieldType;
  errorCode:
    | typeof FafsaErrorCode.PARENT_INCOME_REQUIRED
    | typeof FafsaErrorCode.SPOUSE_INFO_REQUIRED;
  when: (data: CrossSectionInput) => boolean;
  getValue: (data: CrossSectionInput) => unknown;
}> = [
  {
    path: ['income', 'parentIncome'],
    fieldType: FieldType.PARENT_INCOME,
    errorCode: FafsaErrorCode.PARENT_INCOME_REQUIRED,
    when: (data) => data.dependencyStatus === 'dependent',
    getValue: (data) => data.income?.parentIncome,
  },
  {
    path: ['spouse', 'firstName'],
    fieldType: FieldType.SPOUSE_FIRST_NAME,
    errorCode: FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    when: (data) => data.maritalStatus === 'married',
    getValue: (data) => data.spouse?.firstName,
  },
  {
    path: ['spouse', 'lastName'],
    fieldType: FieldType.SPOUSE_LAST_NAME,
    errorCode: FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    when: (data) => data.maritalStatus === 'married',
    getValue: (data) => data.spouse?.lastName,
  },
  {
    path: ['spouse', 'ssn'],
    fieldType: FieldType.SPOUSE_SSN,
    errorCode: FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    when: (data) => data.maritalStatus === 'married',
    getValue: (data) => data.spouse?.ssn,
  },
];

/**
 * `parentIncome` and `spouse` are the only rules that genuinely cross
 * sections, so this is the only refinement needed at the top level.
 * Written defensively (every check guards its own fields' presence via
 * `when`/`getValue`) so it behaves correctly against both the strict and
 * draft schemas below.
 */
function crossSectionRules(
  data: CrossSectionInput,
  ctx: z.core.$RefinementCtx,
) {
  for (const rule of CONDITIONAL_REQUIREMENTS) {
    if (!rule.when(data) || !isBlank(rule.getValue(data))) continue;
    ctx.addIssue({
      code: 'custom',
      path: [...rule.path],
      message: ERROR_MESSAGES[rule.errorCode](rule.fieldType),
      params: { code: rule.errorCode },
    });
  }
}

/** Strict, submit-ready schema — every field required by its own section schema. */
export const fafsaApplicationSchema =
  fafsaApplicationBaseSchema.superRefine(crossSectionRules);

/** Progressive/on-blur schema — validates whatever has been filled in so far. */
export const fafsaApplicationDraftSchema =
  fafsaApplicationDraftBaseSchema.superRefine(crossSectionRules);

export type FafsaApplication = z.infer<typeof fafsaApplicationSchema>;
export type FafsaApplicationDraft = z.infer<typeof fafsaApplicationDraftSchema>;
export type DependencyStatus = FafsaApplication['dependencyStatus'];
export type MaritalStatus = FafsaApplication['maritalStatus'];
