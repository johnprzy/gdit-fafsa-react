import type {
  FafsaPathOfType,
  TextPath,
  NumberPath,
  DatePath,
} from './fafsa-path';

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
/**
 * No `min` prop, unlike `NumberInputProps` — a currency field is
 * `type="text"` under the hood (so it can display "$1,234"), which has no
 * native stepper/spinner for a floor value to hint at. The schema's own
 * `NEGATIVE_INCOME` check remains the actual source of truth regardless.
 */
export type CurrencyInputProps = FieldInputProps<NumberPath>;

export interface RadioOption<V extends string> {
  value: V;
  label: string;
}

/**
 * Generic over `V` (the option value type), not over the keypath —
 * `keypath: FafsaPathOfType<V>` means a mismatched/misspelled option value
 * is a compile error, not just an unconstrained keypath. The reverse
 * (generic over the keypath, with `options` typed from `PathValue<Draft,
 * P>`) doesn't compile as an interface: TS checks a generic interface's
 * field types against the constraint before any real `P` is known, and
 * `PathValue<Draft, P>` isn't provably a `string` for arbitrary `P`.
 */
export interface RadioGroupProps<V extends string> {
  keypath: FafsaPathOfType<V>;
  legend: string;
  options: ReadonlyArray<RadioOption<V>>;
}

export interface SelectOption<V extends string> {
  value: V;
  label: string;
}

/** Same generic-over-`V` reasoning as `RadioGroupProps` above. */
export interface SelectInputProps<V extends string> {
  keypath: FafsaPathOfType<V>;
  label: string;
  placeholder?: string;
  options: ReadonlyArray<SelectOption<V>>;
}
