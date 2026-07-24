/**
 * Focuses the control for a specific keypath (`[data-field="..."]` — see
 * the note on `data-field` in `text-input.tsx`), regardless of whether
 * it's currently invalid. A no-op if nothing matches. This is what lets
 * `ErrorSummary` jump to the field a *specific* error belongs to, as
 * opposed to `focusFirstInvalidField`, which finds the first invalid
 * field in document order without caring which one it is.
 */
export function focusField(keypath: string): void {
  document.querySelector<HTMLElement>(`[data-field="${keypath}"]`)?.focus();
}
