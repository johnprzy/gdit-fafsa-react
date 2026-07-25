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
   * Flips to `true` the first time `VALIDATE_FOR_SUBMIT` runs, and stays
   * that way. Before it, `SET_VALUE` validates with the *draft* schema —
   * a field the user hasn't reached yet is simply absent from `app`, and
   * the draft schema's `.optional()` wrapper correctly treats that as "no
   * error yet." After a submit has been attempted, though, every field is
   * effectively "in scope" regardless of whether the user has personally
   * visited it, so `SET_VALUE` switches to the *strict* schema instead —
   * otherwise, editing any one field would silently drop every other
   * still-blank field's error, since re-validating with the draft schema
   * treats "still absent from `app`" as "not yet touched," not "invalid."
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
      // See the doc comment on `hasAttemptedSubmit`: once a submit has
      // been attempted, every field needs to be validated as required
      // regardless of whether it's been individually touched, so editing
      // one field doesn't make every other still-blank field's error
      // vanish.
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
      // Deliberately re-parses with the *strict* schema, not the draft one
      // `SET_VALUE` uses — the draft schema's `.optional()` wrapper treats
      // a field the user never reached as `undefined` and skips validating
      // it entirely, which is exactly wrong at submit time: every required
      // field needs to be checked regardless of whether it was ever
      // touched. Every path with an error is added to `touched` too, so a
      // field the user never interacted with still shows its message
      // instead of silently failing validation with nothing visible.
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
 * Builds the reducer's initial state from optional caller-supplied data
 * (see `FafsaAppProvider`'s `initialData` prop) — used as `useReducer`'s
 * lazy-init function, so this only ever runs once, on mount, not on every
 * render or every time `initialData` itself changes. With no `initialData`,
 * this is just `initialFafsaAppState`, unchanged. With `initialData`
 * (even `{}`), the seeded `app` is run straight through the exact same
 * `VALIDATE_FOR_SUBMIT` logic a real failed submit uses — the *strict*
 * schema (not the draft one `SET_VALUE` normally uses before a submit has
 * been attempted), with every erroring path added to `touched` and
 * `hasAttemptedSubmit` set `true` — rather than reimplementing that same
 * "strict-parse and touch every problem" logic a second time here.
 * Deliberate, not incidental: `initialData` may be partial or invalid
 * (a saved-but-unfinished application, data from another system), and the
 * whole point of accepting it is to show the user *everything* that's
 * still wrong immediately — a required field that's simply absent from
 * `initialData` needs to be flagged exactly like one the user left blank
 * and tried to submit, not silently treated as "not yet touched" the way
 * the draft schema would. Reusing `VALIDATE_FOR_SUBMIT` instead of a
 * bespoke seed-time computation also means `SET_VALUE`'s existing
 * `hasAttemptedSubmit`-gated schema choice keeps working correctly from
 * the first edit onward: without `hasAttemptedSubmit` already `true`,
 * fixing just one seeded-invalid field would revert `SET_VALUE` to the
 * draft schema and silently drop every other still-blank field's error
 * — the exact bug `hasAttemptedSubmit` exists to prevent (see its own
 * doc comment above), which would otherwise resurface here in a new
 * form. One thing this deliberately does *not* do: move focus to
 * `ErrorSummary` the way a real failed submit does (see
 * `focusErrorSummary`/`fafsa-application.tsx`) — stealing focus on
 * mount, before the user has taken any action at all, would be a jarring
 * surprise rather than a helpful one; `ErrorSummary` still renders
 * immediately (it's gated on `hasAttemptedSubmit`, now `true`), so
 * everything wrong is visible without anything forcibly grabbing focus.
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
