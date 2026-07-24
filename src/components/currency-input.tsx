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
 * instead of `type="number"` — a native number input can't display "$" or
 * thousands separators at all (it rejects any character that isn't part
 * of a plain numeral), so showing the assignment's required "formatted as
 * currency" display means giving up the number input's native stepper and
 * built-in numeric-only typing in exchange for full control over what's
 * shown. The value swaps between a formatted, read-friendly string while
 * blurred ("$1,234.56") and the plain raw number while focused ("1234.56")
 * — reformatting mid-edit would fight the user's cursor position and
 * force them to type around commas/the dollar sign.
 */
export const CurrencyInput: React.FunctionComponent<CurrencyInputProps> = ({
  keypath,
  label,
  placeholder,
}) => {
  const { value, displayedErrors, commit } = useField(keypath);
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
      // Not reachable through normal typing with inputMode="decimal", but
      // a paste can put arbitrary text in a type="text" field — treat
      // unparseable input the same as blank rather than committing NaN
      // into an otherwise-number field.
      commit(null);
      return;
    }
    commit(parsed);
    event.target.value = formatCurrency(parsed);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={keypath}>{label}</label>
      <input
        id={keypath}
        className={styles.input}
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        aria-invalid={isInvalid}
        aria-describedby={errorId}
        // See the comments on data-invalid/data-field in text-input.tsx.
        data-invalid={isInvalid || undefined}
        data-field={keypath}
        onFocus={handleFocus}
        onBlur={handleBlur}
        defaultValue={value !== undefined ? formatCurrency(value) : ''}
      />
      <span id={errorId} className={styles.error}>
        {displayedErrors.map((error) => error.message).join(' ')}
      </span>
    </div>
  );
};
