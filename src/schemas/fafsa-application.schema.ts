import { z } from 'zod';
import { FafsaErrorCode } from './shared/error-codes';
import { FieldType } from './shared/field-types';
import { ERROR_MESSAGES } from './shared/error-messages';
import { usStateSchema } from './shared/us-states';
import { required } from './shared/primitives';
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
 * `.prefault({})` (not `.default({})`) on the three unconditionally-
 * required, object-shaped sections — a section the user never touched at
 * all is `undefined` at submit time, and without this, `z.object()` would
 * reject that `undefined` with one generic "expected object, received
 * undefined" issue at the *section's own* path (e.g. `studentInfo`), never
 * descending into its fields at all — so nothing would show a per-field
 * REQUIRED error, and `data-invalid` (see `text-input.tsx`) would never
 * appear on any of that section's inputs, silently breaking "focus the
 * first invalid field" on submit. `.prefault()` substitutes `{}` for a
 * missing section *and then still validates it* (unlike `.default()`,
 * which would skip validation and just accept the substituted value) —
 * so the substituted `{}` immediately fails each field's own
 * `required()` check, producing the normal per-field REQUIRED issues
 * (`studentInfo.firstName`, etc.) instead of one opaque section-level one.
 * The `as` casts exist only because `.prefault()`'s TS signature expects
 * an already-valid value of the schema's output type — `{}` deliberately
 * isn't one, since the whole point is for it to fail validation.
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
 * The `parentIncome` and `spouse` rules are the only ones that genuinely
 * cross sections (a status flag gating whether another section's fields
 * are required), so this is the only refinement that needs to live at the
 * top level. It's written defensively — every check is gated on the
 * fields it needs being present — so it behaves correctly against both
 * the strict (fully-populated) and draft (partially-populated) schemas
 * below, which both call it.
 */
function crossSectionRules(
  data: CrossSectionInput,
  ctx: z.core.$RefinementCtx,
) {
  if (
    data.dependencyStatus === 'dependent' &&
    data.income?.parentIncome === undefined
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['income', 'parentIncome'],
      message: ERROR_MESSAGES[FafsaErrorCode.PARENT_INCOME_REQUIRED](
        FieldType.PARENT_INCOME,
      ),
      params: { code: FafsaErrorCode.PARENT_INCOME_REQUIRED },
    });
  }

  if (data.maritalStatus === 'married') {
    const spouse = data.spouse ?? {};
    if (!spouse.firstName || spouse.firstName.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['spouse', 'firstName'],
        message: ERROR_MESSAGES[FafsaErrorCode.SPOUSE_INFO_REQUIRED](
          FieldType.SPOUSE_FIRST_NAME,
        ),
        params: { code: FafsaErrorCode.SPOUSE_INFO_REQUIRED },
      });
    }
    if (!spouse.lastName || spouse.lastName.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['spouse', 'lastName'],
        message: ERROR_MESSAGES[FafsaErrorCode.SPOUSE_INFO_REQUIRED](
          FieldType.SPOUSE_LAST_NAME,
        ),
        params: { code: FafsaErrorCode.SPOUSE_INFO_REQUIRED },
      });
    }
    if (!spouse.ssn || spouse.ssn.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['spouse', 'ssn'],
        message: ERROR_MESSAGES[FafsaErrorCode.SPOUSE_INFO_REQUIRED](
          FieldType.SPOUSE_SSN,
        ),
        params: { code: FafsaErrorCode.SPOUSE_INFO_REQUIRED },
      });
    }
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
