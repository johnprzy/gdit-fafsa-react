import styles from './field-input.module.scss';
import type { SelectInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export function SelectInput<V extends string>({
  keypath,
  label,
  placeholder,
  options,
}: SelectInputProps<V>) {
  const { value, displayedErrors, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLSelectElement>) => {
    // The native <select> can only ever emit '' (our own placeholder
    // option, below) or one of the values rendered from `options` — each
    // already typed as exactly `V` — so this cast is safe by
    // construction even though HTMLSelectElement.value is always
    // `string`. '' still safely triggers the field's own required-check
    // (same reasoning as text-input.tsx's handleBlur).
    commit(event.target.value as Parameters<typeof commit>[0]);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      <select
        id={keypath}
        className={styles.input}
        defaultValue={value ?? ''}
        onBlur={handleBlur}
        aria-invalid={isInvalid}
        aria-describedby={errorId}
        // See the comments on data-invalid/data-field in text-input.tsx.
        data-invalid={isInvalid || undefined}
        data-field={keypath}
      >
        {/*
          `disabled`, not `hidden` — `hidden` removes the option from the
          accessibility tree outright, which is inconsistently honored
          across screen readers for the "currently displayed but
          unselectable placeholder" case. `disabled` is universally
          supported at the cost of the placeholder staying visible (though
          unselectable) in the list even after a real choice is made.
        */}
        <option value="" disabled>
          {placeholder ?? 'Select an option'}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
}
