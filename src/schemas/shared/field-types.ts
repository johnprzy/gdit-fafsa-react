/**
 * Identifies every field this schema knows about. Schema functions that
 * build a validation message (`required`, `ssn`, `nonNegativeNumber`,
 * `positiveInteger`) take a `FieldType` rather than a raw label string, and
 * look the friendly name up from `FIELD_LABELS` below — so renaming how a
 * field reads to the user is a one-line change here instead of a hunt
 * through every call site that happens to mention it.
 *
 * A plain `as const` object, not a TS `enum` — same reasoning as
 * `FafsaErrorCode` in `./error-codes.ts`: this project's
 * `erasableSyntaxOnly` tsconfig setting rejects the `enum` keyword outright
 * (it isn't erasable syntax).
 */
export const FieldType = {
  FIRST_NAME: 'FIRST_NAME',
  LAST_NAME: 'LAST_NAME',
  SSN: 'SSN',
  DATE_OF_BIRTH: 'DATE_OF_BIRTH',
  DEPENDENCY_STATUS: 'DEPENDENCY_STATUS',
  MARITAL_STATUS: 'MARITAL_STATUS',
  SPOUSE_FIRST_NAME: 'SPOUSE_FIRST_NAME',
  SPOUSE_LAST_NAME: 'SPOUSE_LAST_NAME',
  SPOUSE_SSN: 'SPOUSE_SSN',
  NUMBER_IN_HOUSEHOLD: 'NUMBER_IN_HOUSEHOLD',
  NUMBER_IN_COLLEGE: 'NUMBER_IN_COLLEGE',
  STUDENT_INCOME: 'STUDENT_INCOME',
  PARENT_INCOME: 'PARENT_INCOME',
  STATE_OF_RESIDENCE: 'STATE_OF_RESIDENCE',
} as const;

export type FieldType = (typeof FieldType)[keyof typeof FieldType];

/**
 * `Record<FieldType, string>` forces this to stay exhaustive at compile
 * time — adding a new `FieldType` member without adding its label here is
 * a type error, not a silent runtime gap.
 */
const FIELD_LABELS: Record<FieldType, string> = {
  [FieldType.FIRST_NAME]: 'First name',
  [FieldType.LAST_NAME]: 'Last name',
  [FieldType.SSN]: 'SSN',
  [FieldType.DATE_OF_BIRTH]: 'Date of birth',
  [FieldType.DEPENDENCY_STATUS]: 'Dependency status',
  [FieldType.MARITAL_STATUS]: 'Marital status',
  [FieldType.SPOUSE_FIRST_NAME]: 'Spouse first name',
  [FieldType.SPOUSE_LAST_NAME]: 'Spouse last name',
  [FieldType.SPOUSE_SSN]: 'Spouse SSN',
  [FieldType.NUMBER_IN_HOUSEHOLD]: 'Number in household',
  [FieldType.NUMBER_IN_COLLEGE]: 'Number in college',
  [FieldType.STUDENT_INCOME]: 'Student income',
  [FieldType.PARENT_INCOME]: 'Parent income',
  [FieldType.STATE_OF_RESIDENCE]: 'State of legal residence',
};

export function fieldLabel(fieldType: FieldType): string {
  return FIELD_LABELS[fieldType];
}
