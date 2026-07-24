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
 * Generic over `V`, the option value type — not over `P` the keypath, and
 * not tied to a fixed `RadioPath` union like `TextPath`/`NumberPath`.
 * `keypath` is typed as `FafsaPathOfType<V>`, the set of paths whose value
 * is assignable to whatever `V` gets inferred from `options`. So
 * `RadioGroup keypath="maritalStatus" options={[{value:'single',...},
 * {value:'married',...}]}` only compiles because `'single'|'married'` is
 * exactly the value type at `maritalStatus` — a mismatched or misspelled
 * option value is a compile error, not just a mismatched keypath. (An
 * earlier version tried the reverse: generic over `P`, with `options`
 * typed from `PathValue<Draft, P>`. That doesn't work as an *interface*
 * declaration — TypeScript checks a generic interface's own field types
 * against the constraint eagerly, before any real `P` is known, and
 * `PathValue<Draft, P>` isn't provably a `string` for an arbitrary
 * `P extends FafsaPath` (it could be a numeric path), so the interface
 * itself failed to compile. Generic-over-`V` sidesteps this: `V extends
 * string` is checkable immediately, and `FafsaPathOfType<V>` is only ever
 * evaluated once a concrete `V` exists.)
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
