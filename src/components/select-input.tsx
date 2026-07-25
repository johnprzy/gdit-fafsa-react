import styles from './field-input.module.scss';
import type { SelectInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export function SelectInput<V extends string>({
  keypath,
  label,
  placeholder,
  options,
}: SelectInputProps<V>) {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLSelectElement>) => {
    // Can only emit '' (the placeholder below) or one of `options`'
    // values, each already typed as V, so this cast is safe by
    // construction despite HTMLSelectElement.value always being `string`.
    commit(event.target.value as Parameters<typeof commit>[0]);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      {required && <span className={styles.requiredHint} aria-hidden={true}>Required</span>}
      <select
        id={keypath}
        className={styles.input}
        defaultValue={value ?? ''}
        onBlur={handleBlur}
        aria-invalid={isInvalid}
        aria-required={required}
        aria-describedby={errorId}
        // See the comment on data-field in text-input.tsx.
        data-field={keypath}
      >
        {/* disabled, not hidden — hidden removes it from the accessibility tree, inconsistently honored across screen readers. */}
        <option value="" disabled>
          {placeholder ?? 'Select an option'}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span id={errorId} className={styles.error} aria-live="polite">
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
}
