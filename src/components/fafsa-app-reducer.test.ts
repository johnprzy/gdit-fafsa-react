import {
  fafsaAppReducer,
  initialFafsaAppState,
  getAtPath,
  type FafsaAppState,
} from './fafsa-app-reducer';

describe('fafsaAppReducer', () => {
  it('SET_VALUE creates a nested section and sets the leaf, without mutating the previous state', () => {
    const next = fafsaAppReducer(initialFafsaAppState, {
      type: 'SET_VALUE',
      keypath: 'household.numberInHousehold',
      value: 4,
    });

    expect(getAtPath(next.app, 'household.numberInHousehold')).toBe(4);
    expect(initialFafsaAppState.app).toEqual({});
  });

  it('SET_VALUE leaves an untouched sibling section object reference unchanged', () => {
    const withIncome = fafsaAppReducer(initialFafsaAppState, {
      type: 'SET_VALUE',
      keypath: 'income.studentIncome',
      value: 5000,
    });

    const withHousehold = fafsaAppReducer(withIncome, {
      type: 'SET_VALUE',
      keypath: 'household.numberInHousehold',
      value: 4,
    });

    expect(withHousehold.app.income).toBe(withIncome.app.income);
  });

  it('SET_VALUE for maritalStatus: married immediately produces spouse errors, with no TOUCH involved', () => {
    const next = fafsaAppReducer(initialFafsaAppState, {
      type: 'SET_VALUE',
      keypath: 'maritalStatus',
      value: 'married',
    });

    expect(next.errors['spouse.firstName']).toBeDefined();
    expect(next.errors['spouse.lastName']).toBeDefined();
    expect(next.errors['spouse.ssn']).toBeDefined();
    expect(next.touched.size).toBe(0);
  });

  it('TOUCH is idempotent: a repeat dispatch for the same path returns the same state reference', () => {
    const touchedOnce = fafsaAppReducer(initialFafsaAppState, {
      type: 'TOUCH',
      keypath: 'studentInfo.firstName',
    });
    const touchedTwice = fafsaAppReducer(touchedOnce, {
      type: 'TOUCH',
      keypath: 'studentInfo.firstName',
    });

    expect(touchedOnce.touched.size).toBe(1);
    expect(touchedTwice).toBe(touchedOnce);
  });

  it('TOUCH never modifies app or errors', () => {
    const state: FafsaAppState = {
      app: { studentInfo: { firstName: 'Jane' } },
      errors: {},
      touched: new Set(),
    };

    const next = fafsaAppReducer(state, {
      type: 'TOUCH',
      keypath: 'studentInfo.firstName',
    });

    expect(next.app).toBe(state.app);
    expect(next.errors).toBe(state.errors);
  });

  it('getAtPath on an unset nested path returns undefined without throwing', () => {
    expect(
      getAtPath(initialFafsaAppState.app, 'household.numberInHousehold'),
    ).toBeUndefined();
    expect(
      getAtPath(initialFafsaAppState.app, 'stateOfResidence'),
    ).toBeUndefined();
  });
});
