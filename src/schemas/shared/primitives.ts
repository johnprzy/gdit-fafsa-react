import { z } from 'zod';
import { FafsaErrorCode } from './error-codes';
import { FieldType } from './field-types';
import { ERROR_MESSAGES } from './error-messages';

const SSN_PATTERN = /^\d{3}-\d{2}-\d{4}$/;
// \p{L} (any Unicode letter) rather than a-zA-Z, so an accented name
// (e.g. "José") isn't rejected — but digits and symbols are.
const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;

/**
 * Every field schema below validates format only when a value is present
 * (blank — null, undefined, or whitespace-only — is never itself an
 * error); required-ness is a separate, orthogonal concern layered on via
 * `required()` below, so conditionally-required fields (spouse info,
 * parent income) can reuse the same schema as always-required ones (SSN)
 * instead of duplicating format checks. `null` and `undefined` are treated
 * identically, matching how the assignment's own sample payload represents
 * "not provided" (`parentIncome: null`). Every failure goes through
 * `ctx.addIssue` with a `params.code` from `FafsaErrorCode` rather than
 * Zod's built-in issue codes, so every issue is machine-readable the same
 * way regardless of which check produced it.
 */

export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return typeof value === 'string' && value.trim().length === 0;
}

/**
 * Wraps any of the field schemas below to additionally reject a blank
 * value with a REQUIRED issue. Apply this at the call site where a field
 * happens to be unconditionally required — conditionally-required fields
 * (e.g. spouse info, only required when married) are left unwrapped and
 * instead checked by a cross-section refinement that already knows the
 * gating condition.
 */
export function required<T>(
  schema: z.ZodType<T | null | undefined>,
  fieldType: FieldType,
) {
  return schema
    .superRefine((value, ctx) => {
      if (isBlank(value)) {
        ctx.addIssue({
          code: 'custom',
          message: ERROR_MESSAGES[FafsaErrorCode.REQUIRED](fieldType),
          params: { code: FafsaErrorCode.REQUIRED },
        });
      }
    })
    .transform((value) => value as T);
}

export function personName(fieldType: FieldType) {
  return z
    .string()
    .nullish()
    .superRefine((value, ctx) => {
      if (isBlank(value)) return;
      if (!NAME_PATTERN.test(value!.trim())) {
        ctx.addIssue({
          code: 'custom',
          message:
            ERROR_MESSAGES[FafsaErrorCode.INVALID_NAME_FORMAT](fieldType),
          params: { code: FafsaErrorCode.INVALID_NAME_FORMAT },
        });
      }
    })
    .transform((value) => value?.trim());
}

export function ssn(fieldType: FieldType) {
  return z
    .string()
    .nullish()
    .superRefine((value, ctx) => {
      if (isBlank(value)) return;
      if (!SSN_PATTERN.test(value!.trim())) {
        ctx.addIssue({
          code: 'custom',
          message: ERROR_MESSAGES[FafsaErrorCode.INVALID_SSN_FORMAT](fieldType),
          params: { code: FafsaErrorCode.INVALID_SSN_FORMAT },
        });
      }
    })
    .transform((value) => value?.trim());
}

export function nonNegativeNumber(fieldType: FieldType) {
  return z
    .number()
    .nullish()
    .superRefine((value, ctx) => {
      if (isBlank(value)) return;
      if (value! < 0) {
        ctx.addIssue({
          code: 'custom',
          message: ERROR_MESSAGES[FafsaErrorCode.NEGATIVE_INCOME](fieldType),
          params: { code: FafsaErrorCode.NEGATIVE_INCOME },
        });
      }
    })
    .transform((value) => (value ?? undefined) as number | undefined);
}

export function positiveInteger(
  fieldType: FieldType,
  tooSmallCode:
    | typeof FafsaErrorCode.MIN_HOUSEHOLD_SIZE
    | typeof FafsaErrorCode.MIN_COLLEGE_SIZE,
) {
  return z
    .number()
    .nullish()
    .superRefine((value, ctx) => {
      if (isBlank(value)) return;
      if (!Number.isInteger(value) || value! < 1) {
        ctx.addIssue({
          code: 'custom',
          message: ERROR_MESSAGES[tooSmallCode](fieldType),
          params: { code: tooSmallCode },
        });
      }
    })
    .transform((value) => (value ?? undefined) as number | undefined);
}
