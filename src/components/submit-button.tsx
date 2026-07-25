import styles from './submit-button.module.scss';
import type { SubmitStatus } from '../hooks/use-submit-fafsa-application';

export interface SubmitButtonProps {
  status: SubmitStatus;
  onClick: () => void;
}

/**
 * Purely presentational — `useSubmitFafsaApplication` owns the submit
 * logic. `type="button"`, not `type="submit"`, so pressing Enter in a
 * field never submits the form; clicking this is the only way to submit.
 * The status message is always rendered (never conditionally mounted, same
 * reasoning as `ShowWhen`) so `aria-live` can reliably announce it — but
 * unlike `ShowWhen`'s, it's meant to be seen, not visually hidden.
 */
export const SubmitButton: React.FunctionComponent<SubmitButtonProps> = ({
  status,
  onClick,
}) => {

  let submitText = 'Submit Application';
  let statusText = '';

  switch (status) {
    case 'submitting': {
      submitText = 'Submitting…';
      statusText = 'Submitting application...';
      break;
    }
    case 'success': {
      statusText = 'Application submitted successfully.';
      break;
    }
    default:
      break;
  }

  return (
    <>
      <button
        className={styles.submitButton}
        type="button"
        disabled={status === 'submitting'}
        onClick={onClick}
      >
        {submitText}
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
        {statusText}
      </div>
    </>
  );
};
