import styles from './submit-button.module.scss';
import type { SubmitStatus } from '../hooks/use-submit-fafsa-application';

export interface SubmitButtonProps {
  status: SubmitStatus;
  onClick: () => void;
}

/**
 * Purely presentational — `useSubmitFafsaApplication` owns the actual
 * submit logic and passes its status down. `type="button"`, not
 * `type="submit"`, and triggered via `onClick`, not a `<form onSubmit>` —
 * this app has no submit-type control anywhere, specifically so pressing
 * Enter in a field never submits the form; clicking this button is the
 * only way to attempt a submission. The status message is always
 * rendered (never conditionally mounted) so `aria-live="polite"` can
 * reliably announce it: a live region has to already exist in the DOM
 * before its content changes for most screen readers to pick up the
 * change — same reasoning as `ShowWhen`'s announcement region. Unlike
 * `ShowWhen`'s, this one is meant to be seen, not just heard, so it isn't
 * visually hidden.
 */
export const SubmitButton: React.FunctionComponent<SubmitButtonProps> = ({
  status,
  onClick,
}) => {
  return (
    <>
      <button
        className={styles.submitButton}
        type="button"
        disabled={status === 'submitting'}
        onClick={onClick}
      >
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
