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
   * True from the first failed `validateForSubmit()` call onward (see
   * `fafsa-app-reducer.ts`'s `VALIDATE_FOR_SUBMIT`), never reset back to
   * false. `ErrorSummary` uses this to stay hidden until the user has
   * actually tried to submit — before that, per-field errors on blur are
   * feedback enough; a top-of-form summary appearing the moment a single
   * field is blurred blank, before a submit has even been attempted,
   * would be premature and naggy.
   */
  hasAttemptedSubmit: boolean;
  getValue: <P extends FafsaPath>(
    keypath: P,
  ) => PathValue<FafsaApplicationDraft, P> | undefined;
  /**
   * `null` is accepted (in addition to the field's own value type and
   * `undefined`) because the underlying Zod schemas treat `null` and
   * `undefined` differently once a section is `.partial()`'d: `undefined`
   * is what "not yet touched" looks like and is short-circuited by
   * `.optional()` with no validation at all, while `null` still delegates
   * into the field's own required-check. A field whose native value can't
   * itself represent "explicitly cleared" as its own empty value (e.g. a
   * number input can't commit `''`) commits `null` on blur instead so a
   * blank required field still surfaces its error.
   */
  setValue: <P extends FafsaPath>(
    keypath: P,
    value: PathValue<FafsaApplicationDraft, P> | null | undefined,
  ) => void;
  touch: (keypath: FafsaPath) => void;
  /**
   * Runs the strict (submit-time) schema against the current draft and
   * returns the result directly, so the caller can branch on success
   * without a second parse. On failure, also marks every field with an
   * error as touched and replaces `errors` with the strict schema's error
   * set (see the note on `VALIDATE_FOR_SUBMIT` in `fafsa-app-reducer.ts`)
   * — applied synchronously (via `flushSync`, see `fafsa-app-provider.tsx`)
   * so the DOM's `data-invalid` attributes are already up to date by the
   * time this returns, letting the caller immediately query for and focus
   * the first invalid field.
   */
  validateForSubmit: () => ParseFafsaApplicationResult;
}

export const FafsaAppContext = createContext<FafsaAppContextValue | undefined>(
  undefined,
);
