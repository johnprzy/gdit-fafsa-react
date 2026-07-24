import { z } from 'zod';
import { FafsaErrorCode } from '../shared/error-codes';
import { FieldType } from '../shared/field-types';
import { ERROR_MESSAGES } from '../shared/error-messages';
import { required, positiveInteger } from '../shared/primitives';

const householdBaseSchema = z.object({
  numberInHousehold: required(
    positiveInteger(
      FieldType.NUMBER_IN_HOUSEHOLD,
      FafsaErrorCode.MIN_HOUSEHOLD_SIZE,
    ),
    FieldType.NUMBER_IN_HOUSEHOLD,
  ),
  numberInCollege: required(
    positiveInteger(
      FieldType.NUMBER_IN_COLLEGE,
      FafsaErrorCode.MIN_COLLEGE_SIZE,
    ),
    FieldType.NUMBER_IN_COLLEGE,
  ),
});

/**
 * The `household` rule (numberInCollege <= numberInHousehold) is scoped to
 * this section's own superRefine, applied separately to both the strict
 * and draft variants below, rather than living in the top-level
 * fafsa-application refine — both fields it needs live in this same object.
 */
function householdCrossFieldRules(
  data: { numberInHousehold?: number; numberInCollege?: number },
  ctx: z.core.$RefinementCtx,
) {
  if (
    data.numberInHousehold !== undefined &&
    data.numberInCollege !== undefined &&
    data.numberInCollege > data.numberInHousehold
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['numberInCollege'],
      message: ERROR_MESSAGES[FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD](),
      params: { code: FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD },
    });
  }
}

export const householdSchema = householdBaseSchema.superRefine(
  householdCrossFieldRules,
);

export const householdDraftSchema = householdBaseSchema
  .partial()
  .superRefine(householdCrossFieldRules);
