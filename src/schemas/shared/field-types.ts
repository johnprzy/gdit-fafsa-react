/**
 * Identifies every field this schema knows about; message-building schema
 * functions take a `FieldType` and look the label up from `FIELD_LABELS`
 * below, so renaming a field's display text is a one-line change instead
 * of a hunt through call sites. Plain `as const` object, not a TS `enum`
 * — same reasoning as `FafsaErrorCode` (`erasableSyntaxOnly` rejects `enum`).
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
