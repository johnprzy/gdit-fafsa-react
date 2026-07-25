import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath, PathValue } from '../types/fafsa-path';
import { useFafsaAppContext } from './use-fafsa-app-context';

export interface UseFieldResult<P extends FafsaPath> {
  value: PathValue<FafsaApplicationDraft, P> | undefined;
  errors: FieldError[];
  displayedErrors: FieldError[];
  /**
   * No standalone `touch()` — marking a field touched without committing
   * a schema-recognized "blank" (`''`/`null`, never plain `undefined`)
   * can never surface a REQUIRED error, since `.optional()` skips
   * `undefined` regardless of the `touched` set. A control with no
   * natural blank value (e.g. an unselected radio group) commits `null`
   * on blur instead — see `radio-group.tsx`.
   */
  commit: (
    value: PathValue<FafsaApplicationDraft, P> | null | undefined,
  ) => void;
}

/**
 * State/behavior only — no `id`/`aria-*`, since those are DOM conventions
 * specific to how a control renders (one `<input>` vs. a radio group with
 * one per option); each component derives its own from `keypath` instead.
 */
export function useField<P extends FafsaPath>(keypath: P): UseFieldResult<P> {
  const ctx = useFafsaAppContext('useField');

  const isTouched = ctx.touched.has(keypath);
  const fieldErrors = ctx.errors[keypath] ?? [];
  const displayedErrors = isTouched ? fieldErrors : [];

  return {
    value: ctx.getValue(keypath),
    errors: fieldErrors,
    displayedErrors,
    commit: (value) => {
      ctx.setValue(keypath, value);
      ctx.touch(keypath);
    },
  };
}
