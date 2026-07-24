import { useReducer, useMemo, type ReactNode } from 'react';
import { FafsaAppContext } from './fafsa-app-context';
import {
  fafsaAppReducer,
  initialFafsaAppState,
  getAtPath,
} from './fafsa-app-reducer';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { FafsaPath, PathValue } from '../types/fafsa-path';

export const FafsaAppProvider: React.FunctionComponent<{
  children: ReactNode;
}> = ({ children }) => {
  const [state, dispatch] = useReducer(fafsaAppReducer, initialFafsaAppState);

  const value = useMemo(
    () => ({
      app: state.app,
      errors: state.errors,
      touched: state.touched,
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
    }),
    [state],
  );

  return (
    <FafsaAppContext.Provider value={value}>
      {children}
    </FafsaAppContext.Provider>
  );
};
