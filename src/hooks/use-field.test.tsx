import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FafsaAppProvider } from '../components/fafsa-app-provider';
import { useField } from './use-field';

const wrapper = ({ children }: { children: ReactNode }) => (
  <FafsaAppProvider>{children}</FafsaAppProvider>
);

describe('useField', () => {
  it('starts untouched with no displayed errors, even once the draft schema has flagged the path', () => {
    // Both fields must share one FafsaAppProvider instance for the marital
    // status change to be visible to the spouse field's error lookup.
    const { result } = renderHook(
      () => ({
        marital: useField('maritalStatus'),
        spouse: useField('spouse.firstName'),
      }),
      { wrapper },
    );

    act(() => {
      result.current.marital.commit('married');
    });

    // Errors exist on the field (proven via the untouched field's own
    // `errors`) but aren't shown until it's touched.
    expect(result.current.spouse.errors.length).toBeGreaterThan(0);
    expect(result.current.spouse.displayedErrors).toEqual([]);
  });

  it('commit populates displayedErrors when invalid', () => {
    const { result } = renderHook(() => useField('studentInfo.firstName'), {
      wrapper,
    });

    expect(result.current.displayedErrors).toEqual([]);

    act(() => {
      // An explicit blank string (a field the user visited and left empty)
      // triggers the REQUIRED check; `undefined` (never entered) does not
      // — the draft schema's `.partial()` short-circuits on `undefined`.
      result.current.commit('');
    });

    expect(result.current.value).toBe('');
    expect(result.current.displayedErrors.length).toBeGreaterThan(0);
  });

  it('commit with a valid value keeps displayedErrors empty', () => {
    const { result } = renderHook(() => useField('studentInfo.firstName'), {
      wrapper,
    });

    act(() => {
      result.current.commit('Jane');
    });

    expect(result.current.value).toBe('Jane');
    expect(result.current.displayedErrors).toEqual([]);
  });

  it('commit(null) is what a control with no natural blank value (e.g. a radio group) uses to surface REQUIRED', () => {
    const { result } = renderHook(() => useField('dependencyStatus'), {
      wrapper,
    });

    expect(result.current.displayedErrors).toEqual([]);

    act(() => {
      result.current.commit(null);
    });

    expect(result.current.value).toBeUndefined();
    expect(result.current.displayedErrors.length).toBeGreaterThan(0);
  });

  it('throws when used outside a FafsaAppProvider', () => {
    expect(() => renderHook(() => useField('studentInfo.firstName'))).toThrow(
      'useField must be used within a FafsaAppProvider',
    );
  });

  it('required is true for an unconditionally-required field regardless of other form data', () => {
    const { result } = renderHook(
      () => useField('studentInfo.firstName'),
      { wrapper },
    );

    expect(result.current.required).toBe(true);
  });

  it('required is false for a conditionally-required field until its gating condition is met', () => {
    const { result } = renderHook(
      () => ({
        marital: useField('maritalStatus'),
        spouseFirstName: useField('spouse.firstName'),
      }),
      { wrapper },
    );

    expect(result.current.spouseFirstName.required).toBe(false);

    act(() => {
      result.current.marital.commit('married');
    });

    expect(result.current.spouseFirstName.required).toBe(true);
  });
});
