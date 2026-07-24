import { z } from 'zod';
import { FafsaErrorCode } from './shared/error-codes';
import { FieldType } from './shared/field-types';
import { ERROR_MESSAGES } from './shared/error-messages';
import { usStateSchema } from './shared/us-states';
import { required } from './shared/primitives';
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

const dependencyStatusValues = ['dependent', 'independent'] as const;
const maritalStatusValues = ['single', 'married'] as const;

const dependencyStatusSchema = required(
  z.enum(dependencyStatusValues).nullish(),
  FieldType.DEPENDENCY_STATUS,
);

const maritalStatusSchema = required(
  z.enum(maritalStatusValues).nullish(),
  FieldType.MARITAL_STATUS,
);

const fafsaApplicationBaseSchema = z.object({
  studentInfo: studentInfoSchema,
  dependencyStatus: dependencyStatusSchema,
  maritalStatus: maritalStatusSchema,
  spouse: spouseSchema.optional(),
  household: householdSchema,
  income: incomeSchema,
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
  dependencyStatus?: (typeof dependencyStatusValues)[number];
  maritalStatus?: (typeof maritalStatusValues)[number];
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
