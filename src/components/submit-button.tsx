import styles from './submit-button.module.scss';
import type { SubmitStatus } from '../hooks/use-submit-fafsa-application';

export interface SubmitButtonProps {
  status: SubmitStatus;
}

/**
 * Purely presentational — `useSubmitFafsaApplication` (called by the
 * `<form onSubmit>` handler) owns the actual submit logic and passes its
 * status down. The status message is always rendered (never conditionally
 * mounted) so `aria-live="polite"` can reliably announce it: a live region
 * has to already exist in the DOM before its content changes for most
 * screen readers to pick up the change — same reasoning as `ShowWhen`'s
 * announcement region. Unlike `ShowWhen`'s, this one is meant to be seen,
 * not just heard, so it isn't visually hidden.
 */
export const SubmitButton: React.FunctionComponent<SubmitButtonProps> = ({
  status,
}) => {
  return (
    <>
      <button type="submit" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Submitting…' : 'Submit Application'}
      </button>
      <div
        role="status"
        aria-live="polite"
        className={
          status === 'success'
            ? `${styles.status} ${styles.success}`
            : styles.status
        }
      >
        {status === 'success' ? 'Application submitted successfully.' : ''}
      </div>
    </>
  );
};
