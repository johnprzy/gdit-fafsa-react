import { useState } from 'react';
import { useFafsaAppContext } from './use-fafsa-app-context';

export type SubmitStatus = 'idle' | 'submitting' | 'success';

/**
 * Owns submit *logic* only: run the strict schema, then simulate an API
 * call and report success/failure. Doesn't touch the DOM (e.g. moving
 * focus) — where focus goes is a property of the rendered form's layout,
 * so that decision belongs to `fafsa-application.tsx`. Takes no arguments:
 * triggered by `SubmitButton`'s `onClick`, not `<form onSubmit>` (this app
 * has no submit-type control, so there's no event to prevent the default of).
 */
export function useSubmitFafsaApplication() {
  const { validateForSubmit } = useFafsaAppContext('useSubmitFafsaApplication');
  const [status, setStatus] = useState<SubmitStatus>('idle');

  const attemptSubmit = async (): Promise<boolean> => {
    const result = validateForSubmit();
    if (!result.success) {
      return false;
    }

    setStatus('submitting');
    // Stands in for a real API call: logs the validated, transformed
    // payload so a submission can be verified without a backend.
    console.log(result.data);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setStatus('success');
    return true;
  };

  return { status, attemptSubmit };
}
