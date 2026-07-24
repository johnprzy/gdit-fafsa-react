import { z } from 'zod';
import { FafsaErrorCode } from './error-codes';
import { FieldType } from './field-types';
import { ERROR_MESSAGES } from './error-messages';

const SSN_PATTERN = /^\d{3}-\d{2}-\d{4}$/;
// \p{L} (any Unicode letter) rather than a-zA-Z, so an accented name
// (e.g. "José") isn't rejected — but digits and symbols are.
const NAME_PATTERN = /^[\p{L}][\p{L}' -]*$/u;

/**
 * Every field schema below is written once, tolerant of a blank value
 * (null, undefined, or an empty/whitespace-only string) — it validates
 * format whenever a value IS present but never complains about a missing
 * one. Whether a field is actually required is a separate, orthogonal
 * concern layered on top via `required()` below, so a field whose
 * required-ness is conditional (spouse info, parent income) can reuse the
 * exact same format-checking schema as one that's always required (student
 * SSN), instead of two near-duplicate implementations that would need to
 * be kept in sync by hand every time a rule changes.
 *
 * `null` is treated the same as `undefined` throughout — real-world/JSON
 * form data (including the assignment's own sample "invalid application"
 * payload, which uses `parentIncome: null`) represents "not provided" as
 * either one.
 *
 * Every failure path goes through ctx.addIssue with a `params.code` from
 * FafsaErrorCode rather than relying on Zod's built-in issue codes, so
 * every issue in the app is machine readable the same way regardless of
 * which check produced it.
 *
 * Functions below take a `FieldType` rather than a raw label string, and
 * build their message via the shared `ERROR_MESSAGES` lookup (organized by
 * `FafsaErrorCode`) — see error-messages.ts.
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
