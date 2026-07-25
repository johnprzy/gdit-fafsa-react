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
 * Lists every currently-invalid, touched field at once, and is the
 * deliberate landing spot for focus after a failed submit (see
 * `focusErrorSummary`, called from `fafsa-application.tsx`'s
 * `handleSubmit`) — rather than jumping straight to the first invalid
 * field, focus moves here so the user gets the full picture up front and
 * a screen reader reads it immediately, then can jump to any individual
 * problem, in any order, via each entry's click handler.
 * `tabIndex={-1}` makes the container programmatically focusable without
 * adding it to the regular Tab order — it's not meant to be a Tab stop on
 * its own, only a deliberate `.focus()` target. Hidden until a submit has
 * actually been attempted (hasAttemptedSubmit) — before that, per-field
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
