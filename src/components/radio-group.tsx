import styles from './field-input.module.scss';
import type { RadioGroupProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export function RadioGroup<V extends string>({
  keypath,
  legend,
  options,
}: RadioGroupProps<V>) {
  const { value, displayedErrors, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = () => {
    // Only commit on blur if nothing has been picked yet. A radio has no
    // natural "typed but blank" value the way text does — `commit(null)`
    // is what makes an unanswered required group actually surface its
    // REQUIRED error (see the note on `commit` in use-field.ts): `null`
    // still delegates into the field's required-check, unlike leaving the
    // value at plain `undefined`, which the draft schema's `.optional()`
    // treats as "never touched" and skips validating entirely. Once a
    // real selection exists, onChange has already committed it — no need
    // to touch anything further on blur.
    if (value === undefined) {
      commit(null);
    }
  };

  return (
    // A group of radios has no single element for aria-describedby to
    // live on the way a text input does, so it's repeated on every
    // option's own <input> — whichever one currently has focus, the
    // description is still reachable. `aria-invalid` is deliberately not
    // set here: it isn't a supported ARIA property for role="radio" (only
    // for input-like roles such as textbox/combobox/spinbutton) — the
    // group's validity is communicated by the description text alone.
    <fieldset className={styles.field} onBlur={handleBlur}>
      <legend>{legend}</legend>
      {options.map((option, index) => {
        const optionId = `${keypath}-${option.value}`;
        return (
          <span key={option.value} className={styles.radioOption}>
            <input
              type="radio"
              id={optionId}
              name={keypath}
              checked={value === option.value}
              onChange={() =>
                // `option.value` is exactly `V`, and `RadioGroupProps` ties
                // `V` to this keypath's own value type via
                // `FafsaPathOfType<V>` — but TypeScript can't unify a
                // generic `V` against `commit`'s parameter type (derived
                // from a separately-inferred `P`) without a concrete
                // instantiation, so this cast just states what the prop
                // types already guarantee structurally.
                commit(option.value as Parameters<typeof commit>[0])
              }
              aria-describedby={errorId}
              // Both only on the first option, not every one — an error
              // (or a jump-to-this-field request) means landing somewhere
              // in the group, and selecting any option resolves the group
              // as a whole immediately via onChange, so the first option
              // is the sensible, single place to land focus either way.
              // See the comments on data-invalid/data-field in
              // text-input.tsx.
              data-invalid={(index === 0 && isInvalid) || undefined}
              data-field={index === 0 ? keypath : undefined}
            />
            <label htmlFor={optionId}>{option.label}</label>
          </span>
        );
      })}
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </fieldset>
  );
}
