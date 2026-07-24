import { useContext } from 'react';
import {
  FafsaAppContext,
  type FafsaAppContextValue,
} from '../components/fafsa-app-context';

/**
 * Shared "must be used within a FafsaAppProvider" guard, factored out so
 * every hook/component that needs the raw context (currently `useField`
 * and `ShowWhen`) doesn't reimplement the same null check and error
 * message. `caller` names the actual hook/component in the thrown message
 * so it's still specific, e.g. "useField must be used within a
 * FafsaAppProvider".
 */
export function useFafsaAppContext(caller: string): FafsaAppContextValue {
  const ctx = useContext(FafsaAppContext);
  if (!ctx) {
    throw new Error(`${caller} must be used within a FafsaAppProvider`);
  }
  return ctx;
}
