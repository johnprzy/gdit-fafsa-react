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
        // Plain data attribute, not an ARIA one — used only as a query
        // hook so a failed submit can find and focus the first invalid
        // field in DOM order (see use-submit-fafsa-application.ts).
        // Omitted entirely when false, rather than "false", so the
        // selector `[data-invalid="true"]` unambiguously matches only
        // fields that are actually invalid right now.
        data-invalid={isInvalid || undefined}
        onBlur={handleBlur}
        defaultValue={value}
      />
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
