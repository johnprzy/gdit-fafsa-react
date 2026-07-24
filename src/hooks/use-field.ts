import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath, PathValue } from '../types/fafsa-path';
import { useFafsaAppContext } from './use-fafsa-app-context';

export interface UseFieldResult<P extends FafsaPath> {
  value: PathValue<FafsaApplicationDraft, P> | undefined;
  touched: boolean;
  errors: FieldError[];
  displayedErrors: FieldError[];
  /**
   * There's deliberately no standalone `touch()` alongside this — marking
   * a field touched without also committing a value the schema recognizes
   * as "blank" (`''`/`null`, never plain `undefined`) can never actually
   * surface a REQUIRED error: `.partial()`'s `.optional()` wrapper treats
   * `undefined` as "not yet touched" and skips validating it entirely,
   * regardless of the `touched` set. A control with no natural "blank"
   * value of its own (e.g. a radio group with nothing selected) still has
   * to `commit(null)` on blur to make that state visible to the schema —
   * see `radio-group.tsx`.
   */
  commit: (
    value: PathValue<FafsaApplicationDraft, P> | null | undefined,
  ) => void;
}

/**
 * Deliberately state/behavior only — no `id`/`aria-*` here. Those are DOM
 * conventions specific to how a given control renders (a single `<input>`
 * keyed by its own keypath vs. e.g. a future radio group with one input
 * per option), so each component derives its own from `keypath` instead
 * of the hook baking in an input-shaped assumption every field type would
 * have to fit.
 */
export function useField<P extends FafsaPath>(keypath: P): UseFieldResult<P> {
  const ctx = useFafsaAppContext('useField');

  const isTouched = ctx.touched.has(keypath);
  const fieldErrors = ctx.errors[keypath] ?? [];
  const displayedErrors = isTouched ? fieldErrors : [];

  return {
    value: ctx.getValue(keypath),
    touched: isTouched,
    errors: fieldErrors,
    displayedErrors,
    commit: (value) => {
      ctx.setValue(keypath, value);
      ctx.touch(keypath);
    },
  };
}
