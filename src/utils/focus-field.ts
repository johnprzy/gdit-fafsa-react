/**
 * Focuses the control for a specific keypath (`[data-field="..."]` — see
 * the note on `data-field` in `text-input.tsx`), regardless of whether
 * it's currently invalid. A no-op if nothing matches. This is what lets
 * each `ErrorSummary` entry jump to the field its own error belongs to
 * (see `focusErrorSummary`, which moves focus to the summary itself
 * rather than a specific field).
 */
export function focusField(keypath: string): void {
  document.querySelector<HTMLElement>(`[data-field="${keypath}"]`)?.focus();
}
