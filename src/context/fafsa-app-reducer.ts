import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import {
  parseFafsaApplicationDraft,
  parseFafsaApplication,
  getFieldErrors,
} from '../schemas/validate';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath } from '../types/fafsa-path';

export interface FafsaAppState {
  app: FafsaApplicationDraft;
  errors: Record<string, FieldError[]>;
  touched: ReadonlySet<FafsaPath>;
  /**
   * Flips true on the first `VALIDATE_FOR_SUBMIT` and stays that way.
   * After that, `SET_VALUE` switches from the draft schema to the strict
   * one, so editing one field doesn't silently clear every other
   * still-blank field's error (the draft schema treats "absent" as "not
   * yet touched," not "invalid").
   */
  hasAttemptedSubmit: boolean;
}

export const initialFafsaAppState: FafsaAppState = {
  app: {},
  errors: {},
  touched: new Set(),
  hasAttemptedSubmit: false,
};

export type FafsaAppAction =
  | { type: 'SET_VALUE'; keypath: FafsaPath; value: unknown }
  | { type: 'TOUCH'; keypath: FafsaPath }
  | { type: 'VALIDATE_FOR_SUBMIT' };

function splitPath(keypath: FafsaPath): [string, string | undefined] {
  const [section, leaf] = keypath.split('.');
  return [section, leaf];
}

function setAtPath(
  app: FafsaApplicationDraft,
  keypath: FafsaPath,
  value: unknown,
): FafsaApplicationDraft {
  const [section, leaf] = splitPath(keypath);
  if (leaf === undefined) {
    return { ...app, [section]: value };
  }
  const currentSection = (app as Record<string, unknown>)[section] as
    Record<string, unknown> | undefined;
  return {
    ...app,
    [section]: { ...currentSection, [leaf]: value },
  };
}

export function getAtPath(
  app: FafsaApplicationDraft,
  keypath: FafsaPath,
): unknown {
  const [section, leaf] = splitPath(keypath);
  if (leaf === undefined) return (app as Record<string, unknown>)[section];
  const currentSection = (app as Record<string, unknown>)[section] as
    Record<string, unknown> | undefined;
  return currentSection?.[leaf];
}

export function fafsaAppReducer(
  state: FafsaAppState,
  action: FafsaAppAction,
): FafsaAppState {
  switch (action.type) {
    case 'SET_VALUE': {
      const app = setAtPath(state.app, action.keypath, action.value);
      // See hasAttemptedSubmit above for why the schema choice flips.
      const errors = getFieldErrors(
        state.hasAttemptedSubmit
          ? parseFafsaApplication(app)
          : parseFafsaApplicationDraft(app),
      );
      return { ...state, app, errors };
    }
    case 'TOUCH': {
      if (state.touched.has(action.keypath)) return state;
      const touched = new Set(state.touched);
      touched.add(action.keypath);
      return { ...state, touched };
    }
    case 'VALIDATE_FOR_SUBMIT': {
      // Strict schema, not draft — checks every required field regardless
      // of whether it was touched, and touches every erroring path so it
      // actually renders instead of failing silently.
      const errors = getFieldErrors(parseFafsaApplication(state.app));
      const touched = new Set(state.touched);
      for (const path of Object.keys(errors)) {
        touched.add(path as FafsaPath);
      }
      return { ...state, errors, touched, hasAttemptedSubmit: true };
    }
  }
}

/**
 * `useReducer`'s lazy-init function for `FafsaAppProvider`'s optional
 * `initialData` prop — runs once, on mount. Reuses `VALIDATE_FOR_SUBMIT`
 * wholesale (strict schema, touches every erroring path, sets
 * `hasAttemptedSubmit`) instead of a bespoke seed-time computation, partly
 * so a required field simply absent from `initialData` is flagged exactly
 * like one the user left blank and submitted, and partly so
 * `hasAttemptedSubmit` is already `true` before the first edit — otherwise
 * fixing one seeded-invalid field would fall back to the draft schema and
 * silently drop every other field's error (see `hasAttemptedSubmit`
 * above). Deliberately doesn't move focus to `ErrorSummary` the way a real
 * failed submit does — stealing focus on mount, before the user has done
 * anything, would be jarring; the summary still renders immediately since
 * it's gated on `hasAttemptedSubmit`.
 */
export function createInitialFafsaAppState(
  initialData?: FafsaApplicationDraft,
): FafsaAppState {
  if (initialData === undefined) {
    return initialFafsaAppState;
  }
  return fafsaAppReducer(
    { ...initialFafsaAppState, app: initialData },
    { type: 'VALIDATE_FOR_SUBMIT' },
  );
}
