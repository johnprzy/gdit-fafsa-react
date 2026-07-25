import styles from './field-input.module.scss';
import type { NumberInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const NumberInput: React.FunctionComponent<NumberInputProps> = ({
  keypath,
  label,
  placeholder,
  min,
}) => {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const raw = event.target.value.trim();
    // Can't hold '' as "cleared" the way text can, so blank commits `null`
    // instead (still routes through the required-check, unlike
    // `undefined`). `raw` is otherwise guaranteed parseable — the HTML
    // spec's value-sanitization for type="number" keeps `.value` either
    // "" or a valid number string.
    commit(raw === '' ? null : Number(raw));
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      {required && <span className={styles.requiredHint} aria-hidden={true}>Required</span>}
      <input
        id={keypath}
        className={styles.input}
        type="number"
        placeholder={placeholder}
        min={min}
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
