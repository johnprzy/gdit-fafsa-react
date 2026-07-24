import styles from './field-input.module.scss';
import type { NumberInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

export const NumberInput: React.FunctionComponent<NumberInputProps> = ({
  keypath,
  label,
  placeholder,
  min,
}) => {
  const { value, displayedErrors, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const raw = event.target.value.trim();
    // A number field can't itself hold '' as "explicitly cleared" the way
    // a text field can, so a blank value commits `null` — that still
    // routes through the field's required-check, unlike `undefined`
    // (which the draft schema treats as "never touched" and skips
    // validating). `raw` is otherwise guaranteed parseable: the HTML spec's
    // value-sanitization algorithm for type="number" keeps its `.value`
    // either "" or a valid number string, however the value got there.
    commit(raw === '' ? null : Number(raw));
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      <input
        id={keypath}
        className={styles.input}
        type="number"
        placeholder={placeholder}
        min={min}
        aria-invalid={isInvalid}
        aria-describedby={errorId}
        // See the comments on data-invalid/data-field in text-input.tsx.
        data-invalid={isInvalid || undefined}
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
