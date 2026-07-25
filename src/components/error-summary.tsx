import styles from './error-summary.module.scss';
import { useFafsaAppContext } from '../hooks/use-fafsa-app-context';
import { focusField } from '../utils/focus-field';
import { errorSummaryHeading } from '../schemas/shared/error-summary-messages';
import type { FafsaPath } from '../types/fafsa-path';

interface ErrorSummaryEntry {
  keypath: string;
  message: string;
}

/**
 * Lists every currently-invalid, touched field, and is the landing spot
 * for focus after a failed submit (see `focusErrorSummary`) — rather than
 * jumping to the first invalid field, so the user gets the full picture
 * up front and can jump to any problem via its entry's click handler.
 * `tabIndex={-1}` makes it a focus target without adding it to the Tab
 * order. Hidden until `hasAttemptedSubmit` — before that, per-field
 * errors on blur are feedback enough.
 */
export const ErrorSummary: React.FunctionComponent = () => {
  const { errors, touched, hasAttemptedSubmit } =
    useFafsaAppContext('ErrorSummary');

  if (!hasAttemptedSubmit) {
    return null;
  }

  const entries: ErrorSummaryEntry[] = Object.entries(errors)
    .filter(([keypath]) => touched.has(keypath as FafsaPath))
    .map(([keypath, fieldErrors]) => ({
      keypath,
      message: fieldErrors.map((error) => error.message).join(' '),
    }));

  if (entries.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      className={styles.summary}
      tabIndex={-1}
      data-error-summary
    >
      <h2 className={styles.heading}>{errorSummaryHeading(entries.length)}</h2>
      <ul className={styles.list}>
        {entries.map((entry) => (
          <li key={entry.keypath}>
            <button
              type="button"
              className={styles.link}
              onClick={() => focusField(entry.keypath)}
            >
              {entry.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
