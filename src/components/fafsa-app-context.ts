import { createContext } from 'react';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type {
  FieldError,
  ParseFafsaApplicationResult,
} from '../schemas/validate';
import type { FafsaPath, PathValue } from '../types/fafsa-path';

export interface FafsaAppContextValue {
  app: FafsaApplicationDraft;
  errors: Record<string, FieldError[]>;
  touched: ReadonlySet<FafsaPath>;
  /**
   * True from the first `VALIDATE_FOR_SUBMIT`, never reset. `ErrorSummary`
   * stays hidden until then — before that, per-field errors on blur are
   * feedback enough; a top-of-form summary on the first blurred-blank
   * field would be premature.
   */
  hasAttemptedSubmit: boolean;
  getValue: <P extends FafsaPath>(
    keypath: P,
  ) => PathValue<FafsaApplicationDraft, P> | undefined;
  /**
   * `null` is accepted alongside the field's value type and `undefined`
   * because the Zod schemas treat them differently once `.partial()`'d:
   * `undefined` means "not yet touched" and skips validation entirely,
   * while `null` still delegates into the required-check. Fields that
   * can't represent "cleared" as their own empty value (e.g. a number
   * input can't commit `''`) commit `null` instead.
   */
  setValue: <P extends FafsaPath>(
    keypath: P,
    value: PathValue<FafsaApplicationDraft, P> | null | undefined,
  ) => void;
  touch: (keypath: FafsaPath) => void;
  /**
   * Runs the strict schema and returns the result directly so the caller
   * can branch on success without a second parse. On failure, also
   * touches every erroring field (see `VALIDATE_FOR_SUBMIT`) synchronously
   * via `flushSync` (see `fafsa-app-provider.tsx`), so `ErrorSummary` is
   * already in the DOM by the time this returns and can be focused.
   */
  validateForSubmit: () => ParseFafsaApplicationResult;
}

export const FafsaAppContext = createContext<FafsaAppContextValue | undefined>(
  undefined,
);
