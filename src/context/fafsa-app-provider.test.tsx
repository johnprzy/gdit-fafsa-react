import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FafsaAppProvider } from './fafsa-app-provider';
import { useFafsaAppContext } from '../hooks/use-fafsa-app-context';
import { useField } from '../hooks/use-field';

const wrapper = ({ children }: { children: ReactNode }) => (
  <FafsaAppProvider>{children}</FafsaAppProvider>
);

describe('validateForSubmit', () => {
  it('returns a failed result and touches every erroring field on an empty app', () => {
    const { result } = renderHook(
      () => ({
        ctx: useFafsaAppContext('test'),
        firstName: useField('studentInfo.firstName'),
        state: useField('stateOfResidence'),
      }),
      { wrapper },
    );

    let submitResult;
    act(() => {
      submitResult = result.current.ctx.validateForSubmit();
    });

    expect(submitResult).toMatchObject({ success: false });
    // Unvisited before submit, now visibly flagged — this is the whole
    // point: a field the user never reached still shows its error once a
    // submit is attempted.
    expect(result.current.firstName.displayedErrors.length).toBeGreaterThan(0);
    expect(result.current.state.displayedErrors.length).toBeGreaterThan(0);
  });

  it('returns a successful result with the schema-transformed data when the app is fully valid', () => {
    const { result } = renderHook(
      () => ({
        ctx: useFafsaAppContext('test'),
        firstName: useField('studentInfo.firstName'),
        lastName: useField('studentInfo.lastName'),
        ssn: useField('studentInfo.ssn'),
        dob: useField('studentInfo.dateOfBirth'),
        dependency: useField('dependencyStatus'),
        marital: useField('maritalStatus'),
        household: useField('household.numberInHousehold'),
        college: useField('household.numberInCollege'),
        income: useField('income.studentIncome'),
        state: useField('stateOfResidence'),
      }),
      { wrapper },
    );

    act(() => {
      result.current.firstName.commit('Jane');
      result.current.lastName.commit('Smith');
      result.current.ssn.commit('123-45-6789');
      result.current.dob.commit('2003-05-15');
      // Independent, not dependent — sidesteps also having to commit
      // parentIncome just to make the fixture valid; that cross-section
      // rule is already covered by fafsa-application.schema.test.ts.
      result.current.dependency.commit('independent');
      result.current.marital.commit('single');
      result.current.household.commit(4);
      result.current.college.commit(1);
      result.current.income.commit(5000);
      result.current.state.commit('CA');
    });

    let submitResult;
    act(() => {
      submitResult = result.current.ctx.validateForSubmit();
    });

    expect(submitResult).toMatchObject({
      success: true,
      data: expect.objectContaining({
        studentInfo: expect.objectContaining({ firstName: 'Jane' }),
        stateOfResidence: 'CA',
      }),
    });
  });
});

describe('initialData prop', () => {
  it('seeds field values and immediately displays every problem, including a field simply absent from the seeded data', () => {
    const initialDataWrapper = ({ children }: { children: ReactNode }) => (
      <FafsaAppProvider
        initialData={{ studentInfo: { firstName: 'Jane', ssn: 'garbage' } }}
      >
        {children}
      </FafsaAppProvider>
    );

    const { result } = renderHook(
      () => ({
        ctx: useFafsaAppContext('test'),
        firstName: useField('studentInfo.firstName'),
        ssn: useField('studentInfo.ssn'),
        lastName: useField('studentInfo.lastName'),
      }),
      { wrapper: initialDataWrapper },
    );

    expect(result.current.firstName.value).toBe('Jane');
    // Invalid seeded data is displayed right away — no need to touch or
    // edit the field first, unlike data the user enters themselves.
    expect(result.current.ssn.value).toBe('garbage');
    expect(result.current.ssn.displayedErrors.length).toBeGreaterThan(0);
    // lastName was never provided at all — the strict schema (not the
    // draft one normal editing uses) flags it as REQUIRED immediately too.
    expect(result.current.lastName.displayedErrors.length).toBeGreaterThan(0);
    expect(result.current.ctx.hasAttemptedSubmit).toBe(true);
  });

  it('keeps every other still-invalid seeded field errored after fixing just one of them', () => {
    const initialDataWrapper = ({ children }: { children: ReactNode }) => (
      <FafsaAppProvider initialData={{ studentInfo: { ssn: 'garbage' } }}>
        {children}
      </FafsaAppProvider>
    );

    const { result } = renderHook(
      () => ({
        ssn: useField('studentInfo.ssn'),
        firstName: useField('studentInfo.firstName'),
      }),
      { wrapper: initialDataWrapper },
    );

    expect(result.current.firstName.displayedErrors.length).toBeGreaterThan(0);

    act(() => {
      result.current.ssn.commit('123-45-6789');
    });

    // The regression this guards against: without hasAttemptedSubmit
    // already true from seed time, fixing ssn would make SET_VALUE fall
    // back to the draft schema, which treats firstName (never touched,
    // in the "has the user visited this" sense) as not-yet-required and
    // silently clears its error.
    expect(result.current.ssn.displayedErrors).toEqual([]);
    expect(result.current.firstName.displayedErrors.length).toBeGreaterThan(0);
  });
});
