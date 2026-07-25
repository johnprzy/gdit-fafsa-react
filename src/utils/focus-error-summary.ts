/**
 * Focuses the error summary (see `error-summary.tsx`) so a screen reader
 * immediately reads the full list of problems, and keyboard/Tab order
 * resumes from there — the DOM-level mechanics behind "take the user to
 * the summary after a failed submit," in place of jumping straight to the
 * first invalid field (see `fafsa-application.tsx`'s `handleSubmit`). A
 * no-op if the summary isn't currently rendered.
 */
export function focusErrorSummary(): void {
  document.querySelector<HTMLElement>('[data-error-summary]')?.focus();
}
