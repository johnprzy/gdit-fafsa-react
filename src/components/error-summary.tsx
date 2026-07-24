import styles from './error-summary.module.scss';
import { useFafsaAppContext } from '../hooks/use-fafsa-app-context';
import { focusField } from '../utils/focus-field';
import type { FafsaPath } from '../types/fafsa-path';

interface ErrorSummaryEntry {
  keypath: string;
  message: string;
}

/**
 * Lists every currently-invalid, touched field at once ("show which fields
 * have errors in a summary" is a distinct core requirement from focusing
 * the first invalid field). Deliberately does NOT take focus itself and
 * does NOT replace the existing focus-first-invalid-field behavior in
 * fafsa-application.tsx's handleSubmit — that gets the user to the first
 * problem immediately; this lets them see and jump to every problem, in
 * any order, via each entry's click handler. Hidden until a submit has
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
    <div role="alert" className={styles.summary}>
      <h2 className={styles.heading}>
        {entries.length === 1
          ? 'There is 1 problem with your submission'
          : `There are ${entries.length} problems with your submission`}
      </h2>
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
