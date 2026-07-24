import { createContext } from 'react';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath, PathValue } from '../types/fafsa-path';

export interface FafsaAppContextValue {
  app: FafsaApplicationDraft;
  errors: Record<string, FieldError[]>;
  touched: ReadonlySet<FafsaPath>;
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
}

export const FafsaAppContext = createContext<FafsaAppContextValue | undefined>(
  undefined,
);
