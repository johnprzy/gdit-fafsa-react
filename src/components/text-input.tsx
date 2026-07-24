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
