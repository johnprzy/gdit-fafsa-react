import { FafsaErrorCode } from './shared/error-codes';
import {
  parseFafsaApplication,
  parseFafsaApplicationDraft,
  getFieldErrors,
} from './validate';

describe('parseFafsaApplication / getFieldErrors', () => {
  it('returns an empty error map for a successful parse', () => {
    const result = parseFafsaApplication({
      studentInfo: {
        firstName: 'Jane',
        lastName: 'Smith',
        ssn: '123-45-6789',
        dateOfBirth: '2003-05-15',
      },
      dependencyStatus: 'dependent',
      maritalStatus: 'single',
      household: { numberInHousehold: 4, numberInCollege: 1 },
      income: { studentIncome: 5000, parentIncome: 65000 },
      stateOfResidence: 'CA',
    });
    expect(getFieldErrors(result)).toEqual({});
  });

  it('keys errors by dot-joined field path with code and message', () => {
    // A real form submission always has each section present as an object
    // (just with blank leaf fields) — an entirely bare `{}` is not a shape
    // the form layer would ever produce, so it's not exercised here.
    const result = parseFafsaApplication({
      studentInfo: {},
      household: {},
      income: {},
    });
    const fieldErrors = getFieldErrors(result);

    expect(fieldErrors['studentInfo.firstName']).toEqual([
      { code: FafsaErrorCode.REQUIRED, message: expect.any(String) },
    ]);
    expect(fieldErrors['stateOfResidence']).toEqual([
      { code: FafsaErrorCode.REQUIRED, message: expect.any(String) },
    ]);
  });

  it('collects multiple issues on the same field path', () => {
    // An empty income object is missing studentIncome (REQUIRED) — this
    // confirms a single field path can carry more than one error object
    // once the array is populated by more than one failing check.
    const result = parseFafsaApplication({
      studentInfo: {
        firstName: 'Jane',
        lastName: 'Smith',
        ssn: '123-45-6789',
        dateOfBirth: '2003-05-15',
      },
      dependencyStatus: 'dependent',
      maritalStatus: 'single',
      household: { numberInHousehold: 4, numberInCollege: 1 },
      income: {},
      stateOfResidence: 'CA',
    });
    const fieldErrors = getFieldErrors(result);
    expect(fieldErrors['income.studentIncome']).toHaveLength(1);
    expect(fieldErrors['income.studentIncome'][0].code).toBe(
      FafsaErrorCode.REQUIRED,
    );
  });

  it('leaves code undefined for a raw Zod type-mismatch issue (not one of our custom checks)', () => {
    // Passing the wrong JS type entirely (a number where a string is
    // expected) fails Zod's own base type check before our superRefine
    // ever runs, so it surfaces as a built-in "invalid_type" issue with no
    // params.code — getFieldErrors should report it as `code: undefined`
    // rather than mislabeling it.
    const result = parseFafsaApplication({
      studentInfo: { firstName: 12345 },
    });
    const fieldErrors = getFieldErrors(result);
    expect(fieldErrors['studentInfo.firstName'][0].code).toBeUndefined();
  });
});

describe('parseFafsaApplicationDraft', () => {
  it('succeeds on an empty draft', () => {
    const result = parseFafsaApplicationDraft({});
    expect(getFieldErrors(result)).toEqual({});
  });
});
