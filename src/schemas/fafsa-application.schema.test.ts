import { FafsaErrorCode } from './shared/error-codes';
import {
  fafsaApplicationSchema,
  fafsaApplicationDraftSchema,
} from './fafsa-application.schema';
import { codeAt } from '../test/zod-issue-helpers';

/**
 * Verbatim from TECHNICAL_ASSIGNMENT_FRONTEND.pdf's "Valid Application"
 * sample — used as a golden fixture so the schema is checked against the
 * exact data shape the assignment itself calls "valid."
 */
const validApplication = {
  studentInfo: {
    firstName: 'Jane',
    lastName: 'Smith',
    ssn: '123-45-6789',
    dateOfBirth: '2003-05-15',
  },
  dependencyStatus: 'dependent',
  maritalStatus: 'single',
  household: {
    numberInHousehold: 4,
    numberInCollege: 1,
  },
  income: {
    studentIncome: 5000,
    parentIncome: 65000,
  },
  stateOfResidence: 'CA',
};

/**
 * Verbatim from the assignment's "Invalid Application (Multiple Errors)"
 * sample. The PDF calls out exactly these 7 problems:
 *  - Student too young (9 years old, must be 14+)
 *  - Invalid SSN format
 *  - Dependent but missing parent income
 *  - Married but missing spouse information
 *  - Negative student income
 *  - Number in college (5) exceeds household (2)
 *  - Missing state selection
 */
const invalidApplication = {
  studentInfo: {
    firstName: 'John',
    lastName: 'Doe',
    ssn: 'invalid',
    dateOfBirth: '2015-01-01',
  },
  dependencyStatus: 'dependent',
  maritalStatus: 'married',
  spouse: {
    firstName: '',
    lastName: '',
    ssn: '',
  },
  household: {
    numberInHousehold: 2,
    numberInCollege: 5,
  },
  income: {
    studentIncome: -1000,
    parentIncome: null,
  },
  stateOfResidence: '',
};

describe('fafsaApplicationSchema — assignment sample data', () => {
  it('parses the assignment "Valid Application" sample cleanly', () => {
    const result = fafsaApplicationSchema.safeParse(validApplication);
    expect(result.success).toBe(true);
  });

  it('flags every one of the 7 documented problems in the "Invalid Application" sample', () => {
    const result = fafsaApplicationSchema.safeParse(invalidApplication);
    expect(result.success).toBe(false);
    if (result.success) return;

    const issues = result.error.issues;

    expect(codeAt(issues, 'studentInfo.dateOfBirth')).toBe(
      FafsaErrorCode.STUDENT_TOO_YOUNG,
    );
    expect(codeAt(issues, 'studentInfo.ssn')).toBe(
      FafsaErrorCode.INVALID_SSN_FORMAT,
    );
    expect(codeAt(issues, 'income.parentIncome')).toBe(
      FafsaErrorCode.PARENT_INCOME_REQUIRED,
    );
    expect(codeAt(issues, 'spouse.firstName')).toBe(
      FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    );
    expect(codeAt(issues, 'spouse.lastName')).toBe(
      FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    );
    expect(codeAt(issues, 'spouse.ssn')).toBe(
      FafsaErrorCode.SPOUSE_INFO_REQUIRED,
    );
    expect(codeAt(issues, 'income.studentIncome')).toBe(
      FafsaErrorCode.NEGATIVE_INCOME,
    );
    expect(codeAt(issues, 'household.numberInCollege')).toBe(
      FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD,
    );
    expect(codeAt(issues, 'stateOfResidence')).toBe(FafsaErrorCode.REQUIRED);
  });
});

describe('fafsaApplicationSchema — parentIncome (dependent -> parent income required)', () => {
  it('requires parent income when dependent', () => {
    const result = fafsaApplicationSchema.safeParse({
      ...validApplication,
      income: { studentIncome: 5000 },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'income.parentIncome')).toBe(
        FafsaErrorCode.PARENT_INCOME_REQUIRED,
      );
    }
  });

  it('does not require parent income when independent', () => {
    const result = fafsaApplicationSchema.safeParse({
      ...validApplication,
      dependencyStatus: 'independent',
      income: { studentIncome: 5000 },
    });
    expect(result.success).toBe(true);
  });
});

describe('fafsaApplicationSchema — spouse (married -> spouse info required)', () => {
  it('requires spouse fields when married', () => {
    const result = fafsaApplicationSchema.safeParse({
      ...validApplication,
      maritalStatus: 'married',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'spouse.firstName')).toBe(
        FafsaErrorCode.SPOUSE_INFO_REQUIRED,
      );
      expect(codeAt(result.error.issues, 'spouse.lastName')).toBe(
        FafsaErrorCode.SPOUSE_INFO_REQUIRED,
      );
      expect(codeAt(result.error.issues, 'spouse.ssn')).toBe(
        FafsaErrorCode.SPOUSE_INFO_REQUIRED,
      );
    }
  });

  it('accepts a fully populated spouse when married', () => {
    const result = fafsaApplicationSchema.safeParse({
      ...validApplication,
      maritalStatus: 'married',
      spouse: {
        firstName: 'John',
        lastName: 'Smith',
        ssn: '987-65-4321',
      },
    });
    expect(result.success).toBe(true);
  });

  it('does not require spouse info when single, even if spouse key is present but empty', () => {
    const result = fafsaApplicationSchema.safeParse({
      ...validApplication,
      maritalStatus: 'single',
      spouse: { firstName: '', lastName: '', ssn: '' },
    });
    expect(result.success).toBe(true);
  });
});

describe('fafsaApplicationDraftSchema — progressive validation', () => {
  it('does not error on a completely empty draft', () => {
    expect(fafsaApplicationDraftSchema.safeParse({}).success).toBe(true);
  });

  it('does not error on a partially-filled draft (only student info touched)', () => {
    const result = fafsaApplicationDraftSchema.safeParse({
      studentInfo: { firstName: 'Jane' },
    });
    expect(result.success).toBe(true);
  });

  it('fires the cross-section rule as soon as the gating field is set, even with nothing else filled in', () => {
    const result = fafsaApplicationDraftSchema.safeParse({
      maritalStatus: 'married',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'spouse.firstName')).toBe(
        FafsaErrorCode.SPOUSE_INFO_REQUIRED,
      );
    }
  });

  it('parses the full valid application the same as the strict schema', () => {
    expect(
      fafsaApplicationDraftSchema.safeParse(validApplication).success,
    ).toBe(true);
  });
});
