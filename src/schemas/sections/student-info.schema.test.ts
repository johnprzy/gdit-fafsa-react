import { FafsaErrorCode } from '../shared/error-codes';
import {
  studentInfoSchema,
  studentInfoDraftSchema,
} from './student-info.schema';
import { codeAt } from '../../test/zod-issue-helpers';

const validStudent = {
  firstName: 'Jane',
  lastName: 'Smith',
  ssn: '123-45-6789',
  dateOfBirth: '2003-05-15',
};

describe('studentInfoSchema', () => {
  it('accepts a fully valid student', () => {
    expect(studentInfoSchema.safeParse(validStudent).success).toBe(true);
  });

  it('age: rejects a student under 14 with STUDENT_TOO_YOUNG', () => {
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      dateOfBirth: '2015-01-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'dateOfBirth')).toBe(
        FafsaErrorCode.STUDENT_TOO_YOUNG,
      );
    }
  });

  it('age: accepts a student who is exactly 14 today', () => {
    const today = new Date();
    const fourteenthBirthday = new Date(
      today.getFullYear() - 14,
      today.getMonth(),
      today.getDate(),
    );
    const isoDate = fourteenthBirthday.toISOString().slice(0, 10);
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      dateOfBirth: isoDate,
    });
    expect(result.success).toBe(true);
  });

  it("age: rejects a student whose birthday hasn't happened yet this year, even though the raw year difference is 14", () => {
    const today = new Date();
    // One day after "today" in the calendar year, 14 years back — the naive
    // `currentYear - birthYear` would read 14, but the birthday hasn't
    // occurred yet this year, so the student is actually still 13.
    const notYetBirthday = new Date(
      today.getFullYear() - 14,
      today.getMonth() + 1,
      today.getDate(),
    );
    const isoDate = notYetBirthday.toISOString().slice(0, 10);
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      dateOfBirth: isoDate,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'dateOfBirth')).toBe(
        FafsaErrorCode.STUDENT_TOO_YOUNG,
      );
    }
  });

  it('rejects a malformed date of birth with INVALID_DATE_FORMAT', () => {
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      dateOfBirth: 'not-a-date',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'dateOfBirth')).toBe(
        FafsaErrorCode.INVALID_DATE_FORMAT,
      );
    }
  });

  it('firstName: rejects a name containing digits with INVALID_NAME_FORMAT', () => {
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      firstName: 'Jane2',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'firstName')).toBe(
        FafsaErrorCode.INVALID_NAME_FORMAT,
      );
    }
  });

  it('ssn: rejects an invalid SSN format with INVALID_SSN_FORMAT', () => {
    const result = studentInfoSchema.safeParse({
      ...validStudent,
      ssn: 'invalid',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'ssn')).toBe(
        FafsaErrorCode.INVALID_SSN_FORMAT,
      );
    }
  });

  it('rejects missing required fields with REQUIRED', () => {
    const result = studentInfoSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'firstName')).toBe(
        FafsaErrorCode.REQUIRED,
      );
      expect(codeAt(result.error.issues, 'lastName')).toBe(
        FafsaErrorCode.REQUIRED,
      );
      expect(codeAt(result.error.issues, 'ssn')).toBe(FafsaErrorCode.REQUIRED);
      expect(codeAt(result.error.issues, 'dateOfBirth')).toBe(
        FafsaErrorCode.REQUIRED,
      );
    }
  });
});

describe('studentInfoDraftSchema', () => {
  it('does not error on an empty draft (nothing touched yet)', () => {
    expect(studentInfoDraftSchema.safeParse({}).success).toBe(true);
  });

  it('still flags an individual touched-but-blank field', () => {
    const result = studentInfoDraftSchema.safeParse({ firstName: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'firstName')).toBe(
        FafsaErrorCode.REQUIRED,
      );
    }
  });
});
