import styles from './field-input.module.scss';
import type { CurrencyInputProps } from '../types/field-props';
import { useField } from '../hooks/use-field';

// USD's default fraction digits are already 2 ("$5,000.00"), so no
// explicit minimumFractionDigits/maximumFractionDigits are needed.
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

/**
 * Same blur-commits-a-typed-value shape as `NumberInput`, but `type="text"`
 * — a native number input can't display "$" or thousands separators at
 * all, so showing currency formatting means trading its stepper/numeric-
 * only typing for full control over what's shown. Value swaps between a
 * formatted string while blurred ("$1,234.56") and the raw number while
 * focused ("1234.56"), since reformatting mid-edit would fight the
 * cursor. An unparseable value (e.g. a letter) is allowed to sit in the
 * field while typing; only on blur is it rejected, clearing the field so
 * the display matches the REQUIRED error rather than showing stale text.
 */
export const CurrencyInput: React.FunctionComponent<CurrencyInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, required, commit } = useField(keypath);
  const errorId = `${keypath}-error`;
  const isInvalid = displayedErrors.length > 0;

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    if (value !== undefined) {
      event.target.value = String(value);
    }
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    // Strip a leading "$" and any thousands separators before parsing —
    // the user may have typed them, pasted a previously-formatted value,
    // or this may be the untouched formatted display itself.
    const raw = event.target.value.trim().replace(/[$,]/g, '');
    if (raw === '') {
      commit(null);
      return;
    }
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) {
      // Clear the field itself, not just the committed value, so the
      // display matches the REQUIRED error instead of showing stale text.
      commit(null);
      event.target.value = '';
      return;
    }
    commit(parsed);
    event.target.value = formatCurrency(parsed);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      {required && <span className={styles.requiredHint} aria-hidden={true}>Required</span>}
      <input
        id={keypath}
        className={styles.input}
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-required={required}
        aria-describedby={errorId}
        // See the comment on data-field in text-input.tsx.
        data-field={keypath}
        onFocus={handleFocus}
        onBlur={handleBlur}
        defaultValue={value !== undefined ? formatCurrency(value) : ''}
      />
      <span id={errorId} className={styles.error} aria-live="polite">
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
