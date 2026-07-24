import { useContext } from 'react';
import { FafsaAppContext } from '../components/fafsa-app-context';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath, PathValue } from '../types/fafsa-path';

export interface UseFieldResult<P extends FafsaPath> {
  value: PathValue<FafsaApplicationDraft, P> | undefined;
  touched: boolean;
  errors: FieldError[];
  displayedErrors: FieldError[];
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
  const ctx = useContext(FafsaAppContext);
  if (!ctx) {
    throw new Error('useField must be used within a FafsaAppProvider');
  }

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
