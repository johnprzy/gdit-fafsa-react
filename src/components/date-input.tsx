import styles from './field-input.module.scss';
import type { DateInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const DateInput: React.FunctionComponent<DateInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, commit } = useField(keypath);
  const errorId = `${keypath}-error`;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    // Always commit the raw value, including '' — see the identical note
    // in text-input.tsx's handleBlur.
    commit(event.target.value);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      <input
        id={keypath}
        className={styles.input}
        type="date"
        placeholder={placeholder}
        aria-invalid={displayedErrors.length > 0}
        aria-describedby={errorId}
        onBlur={handleBlur}
        defaultValue={value}
      />
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
