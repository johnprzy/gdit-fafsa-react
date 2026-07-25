import styles from './field-input.module.scss';
import type { RadioGroupProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export function RadioGroup<V extends string>({
  keypath,
  legend,
  options,
}: RadioGroupProps<V>) {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;

  const handleBlur = () => {
    // A radio has no "typed but blank" value like text does, so an
    // unanswered required group needs an explicit commit(null) to surface
    // its REQUIRED error — undefined would leave the draft schema
    // treating it as untouched. A real selection already commits via
    // onChange, so this only fires for the still-blank case.
    if (value === undefined) {
      commit(null);
    }
  };

  return (
    // aria-describedby repeats on every option (no single element for a
    // group to hang it on). No aria-invalid — unsupported on both
    // role="radio" and role="radiogroup", so validity is communicated by
    // the description text alone. role="radiogroup" (overriding the
    // <fieldset> default of "group") is what makes aria-required
    // meaningful here — aria-required isn't a supported property of
    // role="radio" on the individual options, only of the group as a whole.
    <fieldset
      className={styles.field}
      role="radiogroup"
      aria-required={required}
      onBlur={handleBlur}
    >
      <legend>
        {legend}
        {required && (
          <span className={styles.requiredHint} aria-hidden={true}>
            Required
          </span>
        )}
      </legend>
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
                // Prop types already guarantee option.value fits commit's
                // parameter; TS just can't unify the two separately-
                // inferred generics without this cast.
                commit(option.value as Parameters<typeof commit>[0])
              }
              aria-describedby={errorId}
              // Only the first option — a single sensible place to land a
              // jump-to-this-field request (see data-field in
              // text-input.tsx), since any option resolves the whole group.
              data-field={index === 0 ? keypath : undefined}
            />
            <label htmlFor={optionId}>{option.label}</label>
          </span>
        );
      })}
      <span id={errorId} className={styles.error} aria-live="polite">
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </fieldset>
  );
}
