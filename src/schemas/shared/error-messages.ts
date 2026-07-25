import { FafsaErrorCode } from './error-codes';
import { FieldType, fieldLabel } from './field-types';

/**
 * Every validation message, organized by `FafsaErrorCode` instead of
 * scattered as inline template literals at each `ctx.addIssue()` call.
 * Most codes take the `FieldType` that failed; a few fixed-field rules
 * (`COLLEGE_EXCEEDS_HOUSEHOLD`, `INVALID_STATE`) take nothing;
 * `STUDENT_TOO_YOUNG` takes the age threshold so wording stays in sync
 * with the actual rule. `ErrorMessages` being a plain object type (not
 * `Record<FafsaErrorCode, X>` for one `X`) makes TS enforce both
 * exhaustiveness and each entry's own argument shape.
 */
type FieldMessage = (fieldType: FieldType) => string;
type FixedMessage = () => string;
type AgeMessage = (minAge: number) => string;

interface ErrorMessages {
  [FafsaErrorCode.REQUIRED]: FieldMessage;
  [FafsaErrorCode.INVALID_SSN_FORMAT]: FieldMessage;
  [FafsaErrorCode.INVALID_NAME_FORMAT]: FieldMessage;
  [FafsaErrorCode.INVALID_DATE_FORMAT]: FixedMessage;
  [FafsaErrorCode.STUDENT_TOO_YOUNG]: AgeMessage;
  [FafsaErrorCode.NEGATIVE_INCOME]: FieldMessage;
  [FafsaErrorCode.MIN_HOUSEHOLD_SIZE]: FieldMessage;
  [FafsaErrorCode.MIN_COLLEGE_SIZE]: FieldMessage;
  [FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD]: FixedMessage;
  [FafsaErrorCode.INVALID_STATE]: FixedMessage;
  [FafsaErrorCode.PARENT_INCOME_REQUIRED]: FieldMessage;
  [FafsaErrorCode.SPOUSE_INFO_REQUIRED]: FieldMessage;
}

export const ERROR_MESSAGES: ErrorMessages = {
  [FafsaErrorCode.REQUIRED]: (fieldType) =>
    `${fieldLabel(fieldType)} is required.`,
  [FafsaErrorCode.INVALID_SSN_FORMAT]: (fieldType) =>
    `${fieldLabel(fieldType)} must be in the format XXX-XX-XXXX.`,
  [FafsaErrorCode.INVALID_NAME_FORMAT]: (fieldType) =>
    `${fieldLabel(fieldType)} may only contain letters, spaces, hyphens, and apostrophes.`,
  [FafsaErrorCode.INVALID_DATE_FORMAT]: () =>
    'Enter a valid date of birth in YYYY-MM-DD format.',
  [FafsaErrorCode.STUDENT_TOO_YOUNG]: (minAge) =>
    `Student must be at least ${minAge} years old.`,
  [FafsaErrorCode.NEGATIVE_INCOME]: (fieldType) =>
    `${fieldLabel(fieldType)} cannot be negative.`,
  [FafsaErrorCode.MIN_HOUSEHOLD_SIZE]: (fieldType) =>
    `${fieldLabel(fieldType)} must be at least 1.`,
  [FafsaErrorCode.MIN_COLLEGE_SIZE]: (fieldType) =>
    `${fieldLabel(fieldType)} must be at least 1.`,
  [FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD]: () =>
    'Number in college cannot exceed number in household.',
  [FafsaErrorCode.INVALID_STATE]: () =>
    'Enter a valid two-letter US state code (e.g. CA, NY).',
  [FafsaErrorCode.PARENT_INCOME_REQUIRED]: (fieldType) =>
    `${fieldLabel(fieldType)} is required when dependency status is "Dependent".`,
  [FafsaErrorCode.SPOUSE_INFO_REQUIRED]: (fieldType) =>
    `${fieldLabel(fieldType)} is required when marital status is "Married".`,
};
