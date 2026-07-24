/**
 * Focuses the first element marked `data-invalid="true"`, in document
 * order — the DOM-level mechanics behind "take the user to the first
 * form element with an error" (see `fafsa-application.tsx`, and the note
 * on `data-invalid` in `text-input.tsx`). A no-op if nothing matches.
 * Pulled out as its own small, framework-free function so the "nothing
 * matched" branch is trivially testable without needing to contrive a
 * full-form scenario where validation fails but nothing is marked
 * invalid — which can't actually happen with the real schema/fields, but
 * is still worth defending against defensively.
 */
export function focusFirstInvalidField(): void {
  document.querySelector<HTMLElement>('[data-invalid="true"]')?.focus();
}
