import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import {
  parseFafsaApplicationDraft,
  getFieldErrors,
} from '../schemas/validate';
import type { FieldError } from '../schemas/validate';
import type { FafsaPath } from '../types/fafsa-path';

export interface FafsaAppState {
  app: FafsaApplicationDraft;
  errors: Record<string, FieldError[]>;
  touched: ReadonlySet<FafsaPath>;
}

export const initialFafsaAppState: FafsaAppState = {
  app: {},
  errors: {},
  touched: new Set(),
};

export type FafsaAppAction =
  | { type: 'SET_VALUE'; keypath: FafsaPath; value: unknown }
  | { type: 'TOUCH'; keypath: FafsaPath };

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
      const errors = getFieldErrors(parseFafsaApplicationDraft(app));
      return { ...state, app, errors };
    }
    case 'TOUCH': {
      if (state.touched.has(action.keypath)) return state;
      const touched = new Set(state.touched);
      touched.add(action.keypath);
      return { ...state, touched };
    }
  }
}
