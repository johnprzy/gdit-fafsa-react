import {
  fafsaAppReducer,
  initialFafsaAppState,
  createInitialFafsaAppState,
  getAtPath,
  type FafsaAppState,
} from './fafsa-app-reducer';

describe('createInitialFafsaAppState', () => {
  it('matches the plain initial state when called with no data', () => {
    expect(createInitialFafsaAppState()).toEqual(initialFafsaAppState);
  });

  it('seeds app with the provided data', () => {
    const state = createInitialFafsaAppState({
      studentInfo: { firstName: 'Jane' },
    });

    expect(getAtPath(state.app, 'studentInfo.firstName')).toBe('Jane');
  });

  it('runs the strict schema, not the draft one, so a field simply absent from the seeded data still errors as REQUIRED', () => {
    const state = createInitialFafsaAppState({
      studentInfo: { firstName: 'Jane' },
    });

    // lastName was never provided at all — the draft schema would treat
    // that as "not yet touched" and skip it entirely; the strict schema
    // (what a real submit attempt uses) flags it as REQUIRED instead,
    // which is the whole point of seeding via initialData in the first
    // place: surface everything wrong immediately.
    expect(state.errors['studentInfo.lastName']).toBeDefined();
  });

  it('touches every erroring path and sets hasAttemptedSubmit, so errors are actually visible immediately, not just computed', () => {
    const state = createInitialFafsaAppState({
      studentInfo: { ssn: 'not-a-real-ssn' },
    });

    expect(state.errors['studentInfo.ssn']).toBeDefined();
    expect(state.touched.has('studentInfo.ssn')).toBe(true);
    expect(state.hasAttemptedSubmit).toBe(true);
  });

  it('runs cross-section rules against seeded data too (married with no spouse info)', () => {
    const state = createInitialFafsaAppState({ maritalStatus: 'married' });

    expect(state.errors['spouse.firstName']).toBeDefined();
    expect(state.touched.has('spouse.firstName')).toBe(true);
  });

  it('produces no errors and stays hasAttemptedSubmit once the seeded data is already fully valid', () => {
    const state = createInitialFafsaAppState({
      studentInfo: {
        firstName: 'Jane',
        lastName: 'Smith',
        ssn: '123-45-6789',
        dateOfBirth: '2003-05-15',
      },
      dependencyStatus: 'independent',
      maritalStatus: 'single',
      household: { numberInHousehold: 4, numberInCollege: 1 },
      income: { studentIncome: 5000 },
      stateOfResidence: 'CA',
    });

    expect(state.errors).toEqual({});
    // hasAttemptedSubmit still flips true — mirrors a real submit that
    // happens to already be valid; harmless, since ErrorSummary only
    // renders when there's also at least one entry to show.
    expect(state.hasAttemptedSubmit).toBe(true);
  });
});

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
      hasAttemptedSubmit: false,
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

  describe('VALIDATE_FOR_SUBMIT', () => {
    it('flags every required field as errored on a completely empty app, unlike SET_VALUE (draft schema)', () => {
      const next = fafsaAppReducer(initialFafsaAppState, {
        type: 'VALIDATE_FOR_SUBMIT',
      });

      expect(next.errors['studentInfo.firstName']).toBeDefined();
      expect(next.errors['dependencyStatus']).toBeDefined();
      expect(next.errors['maritalStatus']).toBeDefined();
      expect(next.errors['household.numberInHousehold']).toBeDefined();
      expect(next.errors['stateOfResidence']).toBeDefined();
    });

    it('touches every path that has an error, so an untouched field still displays it', () => {
      const next = fafsaAppReducer(initialFafsaAppState, {
        type: 'VALIDATE_FOR_SUBMIT',
      });

      expect(next.touched.has('studentInfo.firstName')).toBe(true);
      expect(next.touched.has('stateOfResidence')).toBe(true);
    });

    it('preserves already-touched paths alongside the newly-touched ones', () => {
      const touchedFirst = fafsaAppReducer(initialFafsaAppState, {
        type: 'TOUCH',
        keypath: 'studentInfo.lastName',
      });

      const next = fafsaAppReducer(touchedFirst, {
        type: 'VALIDATE_FOR_SUBMIT',
      });

      expect(next.touched.has('studentInfo.lastName')).toBe(true);
      expect(next.touched.has('studentInfo.firstName')).toBe(true);
    });

    it('produces no errors and leaves app untouched-as-is when the strict schema already passes', () => {
      const validApp = {
        studentInfo: {
          firstName: 'Jane',
          lastName: 'Smith',
          ssn: '123-45-6789',
          dateOfBirth: '2003-05-15',
        },
        dependencyStatus: 'dependent' as const,
        maritalStatus: 'single' as const,
        household: { numberInHousehold: 4, numberInCollege: 1 },
        income: { studentIncome: 5000, parentIncome: 65000 },
        stateOfResidence: 'CA' as const,
      };
      const state: FafsaAppState = {
        app: validApp,
        errors: {},
        touched: new Set(),
        hasAttemptedSubmit: false,
      };

      const next = fafsaAppReducer(state, { type: 'VALIDATE_FOR_SUBMIT' });

      expect(next.errors).toEqual({});
      expect(next.app).toBe(state.app);
    });

    it('sets hasAttemptedSubmit to true', () => {
      const next = fafsaAppReducer(initialFafsaAppState, {
        type: 'VALIDATE_FOR_SUBMIT',
      });

      expect(next.hasAttemptedSubmit).toBe(true);
      expect(initialFafsaAppState.hasAttemptedSubmit).toBe(false);
    });
  });

  describe('SET_VALUE after a submit has been attempted', () => {
    it("does not clear other still-blank required fields' errors when one field is fixed", () => {
      const afterFailedSubmit = fafsaAppReducer(initialFafsaAppState, {
        type: 'VALIDATE_FOR_SUBMIT',
      });
      expect(afterFailedSubmit.errors['studentInfo.lastName']).toBeDefined();

      const afterFixingFirstName = fafsaAppReducer(afterFailedSubmit, {
        type: 'SET_VALUE',
        keypath: 'studentInfo.firstName',
        value: 'Jane',
      });

      // The field that was just fixed no longer errors...
      expect(
        afterFixingFirstName.errors['studentInfo.firstName'],
      ).toBeUndefined();
      // ...but every other still-blank required field still does, instead
      // of silently disappearing because the draft schema would otherwise
      // treat "never individually committed" as "not yet touched."
      expect(afterFixingFirstName.errors['studentInfo.lastName']).toBeDefined();
      expect(afterFixingFirstName.errors['dependencyStatus']).toBeDefined();
      expect(afterFixingFirstName.errors['stateOfResidence']).toBeDefined();
    });

    it('still uses the draft schema (no premature errors) before any submit has been attempted', () => {
      const next = fafsaAppReducer(initialFafsaAppState, {
        type: 'SET_VALUE',
        keypath: 'studentInfo.firstName',
        value: 'Jane',
      });

      expect(next.errors['studentInfo.lastName']).toBeUndefined();
    });
  });
});
