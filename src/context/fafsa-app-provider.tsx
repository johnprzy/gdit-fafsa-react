import { useReducer, useMemo, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { FafsaAppContext } from './fafsa-app-context';
import {
  fafsaAppReducer,
  createInitialFafsaAppState,
  getAtPath,
} from './fafsa-app-reducer';
import { parseFafsaApplication } from '../schemas/validate';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FafsaPath, PathValue } from '../types/fafsa-path';

export const FafsaAppProvider: React.FunctionComponent<{
  children: ReactNode;
  /**
   * Seeds the form with existing data — may be partial or invalid. Run
   * through the strict schema immediately (see `createInitialFafsaAppState`)
   * so every problem, including an absent required field, surfaces right
   * away; `ErrorSummary` renders immediately as a result. A one-time seed,
   * not a controlled value, consistent with every field being an
   * uncontrolled input elsewhere: changing `initialData` after mount does
   * not resync the form, which would fight the user's own edits.
   */
  initialData?: FafsaApplicationDraft;
}> = ({ children, initialData }) => {
  const [state, dispatch] = useReducer(
    fafsaAppReducer,
    initialData,
    createInitialFafsaAppState,
  );

  const value = useMemo(
    () => ({
      app: state.app,
      errors: state.errors,
      touched: state.touched,
      hasAttemptedSubmit: state.hasAttemptedSubmit,
      getValue: <P extends FafsaPath>(keypath: P) =>
        // `??` (not `||`) coalesces only null/undefined, preserving falsy-
        // but-set values like 0. A stored `null` (see setValue) reads back
        // as `undefined` here since `defaultValue` doesn't accept `null`.
        (getAtPath(state.app, keypath) ?? undefined) as
          PathValue<FafsaApplicationDraft, P> | undefined,
      setValue: <P extends FafsaPath>(
        keypath: P,
        val: PathValue<FafsaApplicationDraft, P> | null | undefined,
      ) => dispatch({ type: 'SET_VALUE', keypath, value: val }),
      touch: (keypath: FafsaPath) => dispatch({ type: 'TOUCH', keypath }),
      validateForSubmit: () => {
        const result = parseFafsaApplication(state.app);
        if (!result.success) {
          // flushSync forces this update to apply and commit to the DOM
          // synchronously, before validateForSubmit returns — the caller
          // (the submit handler) needs to immediately query the DOM for
          // the now-rendered ErrorSummary and focus it, which only works
          // if it's already there by the time it does.
          flushSync(() => {
            dispatch({ type: 'VALIDATE_FOR_SUBMIT' });
          });
        }
        return result;
      },
    }),
    [state],
  );

  return (
    <FafsaAppContext.Provider value={value}>
      {children}
    </FafsaAppContext.Provider>
  );
};
