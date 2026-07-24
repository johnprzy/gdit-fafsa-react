import type { TextPath, NumberPath, DatePath } from './fafsa-path';

interface FieldInputProps<P extends string> {
  keypath: P;
  label: string;
  placeholder?: string;
}

export type TextInputProps = FieldInputProps<TextPath>;
/**
 * `min` is a native-input UX hint only (keyboard stepping/spinner floor,
 * mobile numeric keypad behavior) — it doesn't replace the schema's own
 * NEGATIVE_INCOME/MIN_HOUSEHOLD_SIZE/MIN_COLLEGE_SIZE checks, which remain
 * the actual source of truth and still run (and display an error) even if
 * a value below `min` reaches the field some other way (paste, autofill).
 */
export type NumberInputProps = FieldInputProps<NumberPath> & { min?: number };
export type DateInputProps = FieldInputProps<DatePath>;
