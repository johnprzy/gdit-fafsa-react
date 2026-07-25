import styles from './field-input.module.scss';
import type { DateInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const DateInput: React.FunctionComponent<DateInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    // Always commit the raw value, including '' — see the identical note
    // in text-input.tsx's handleBlur.
    commit(event.target.value);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      {required && <span className={styles.requiredHint}>Required</span>}
      <input
        id={keypath}
        className={styles.input}
        type="date"
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-required={required}
        aria-describedby={errorId}
        // See the comment on data-field in text-input.tsx.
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
