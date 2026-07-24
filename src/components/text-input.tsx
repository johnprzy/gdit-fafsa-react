import styles from './field-input.module.scss';
import type { TextInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const TextInput: React.FunctionComponent<TextInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    // Always commit the trimmed value, including '' — an empty string
    // still safely delegates into the field's own required-check (unlike
    // `undefined`, which the draft schema's `.partial()` short-circuits
    // on, treating it as "never touched" rather than "cleared").
    commit(event.target.value.trim());
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      <input
        id={keypath}
        className={styles.input}
        type="text"
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-describedby={errorId}
        // Plain data attributes, not ARIA ones — query hooks only.
        // data-invalid: a failed submit finds and focuses the first
        // invalid field in DOM order (see focus-first-invalid-field.ts).
        // Omitted entirely when false, rather than "false", so the
        // selector `[data-invalid="true"]` unambiguously matches only
        // fields that are actually invalid right now.
        data-invalid={isInvalid || undefined}
        // data-field: identifies *this* field regardless of validity, so
        // ErrorSummary's per-entry links can jump straight to the field a
        // given error belongs to (see focus-field.ts).
        data-field={keypath}
        onBlur={handleBlur}
        defaultValue={value}
      />
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
