import styles from './field-input.module.scss';
import type { TextInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const TextInput: React.FunctionComponent<TextInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    // '' still delegates into the required-check, unlike `undefined`,
    // which `.optional()` treats as "never touched."
    commit(event.target.value.trim());
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      {required && <span className={styles.requiredHint} aria-hidden={true}>Required</span>}
      <input
        id={keypath}
        className={styles.input}
        type="text"
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-required={required}
        aria-describedby={errorId}
        // Plain data attribute (not ARIA) — a query hook so ErrorSummary's
        // entries can jump straight to the field an error belongs to (see
        // focus-field.ts).
        data-field={keypath}
        onBlur={handleBlur}
        defaultValue={value}
      />
      <span id={errorId} className={styles.error} aria-live="polite">
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
