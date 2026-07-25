import { useState } from 'react';
import { useFafsaAppContext } from './use-fafsa-app-context';

export type SubmitStatus = 'idle' | 'submitting' | 'success';

/**
 * Owns the form's submit *logic*: run the strict schema, and either
 * simulate an API call and report success, or report failure. Returns
 * whether the attempt succeeded rather than acting on failure itself —
 * deliberately doesn't touch the DOM (e.g. moving focus to the error
 * summary). Where focus should go in response to a failed validation is
 * a property of a specific rendered form's layout, not this hook's
 * business logic, so that decision belongs to the component that renders
 * the form (`fafsa-application.tsx`), not here. Takes no arguments —
 * triggered by `SubmitButton`'s own `onClick`, not a native `<form
 * onSubmit>` (this app has no submit-type control anywhere, specifically
 * so pressing Enter in a field never submits the form), so there's no
 * event to receive or prevent the default of.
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
    // Stands in for a real API call: logs the validated, schema-
    // transformed payload (trimmed strings, uppercased state code, etc.)
    // so a submission can be verified without an actual backend, then
    // waits a second — simulating network latency — before reporting
    // success.
    console.log(result.data);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setStatus('success');
    return true;
  };

  return { status, attemptSubmit };
}
