import { FafsaErrorCode } from './error-codes';
import { FieldType } from './field-types';
import {
  required,
  personName,
  ssn,
  nonNegativeNumber,
  positiveInteger,
} from './primitives';
import { codesOf } from '../../test/zod-issue-helpers';

describe('required', () => {
  const schema = required(
    personName(FieldType.FIRST_NAME),
    FieldType.FIRST_NAME,
  );

  it('passes through a non-blank value from the wrapped schema unchanged', () => {
    const result = schema.safeParse('  Jane  ');
    expect(result.success).toBe(true);
    expect(result.success && result.data).toBe('Jane');
  });

  it('rejects an empty string with REQUIRED', () => {
    const result = schema.safeParse('');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([FafsaErrorCode.REQUIRED]);
    }
  });

  it('rejects undefined with REQUIRED', () => {
    const result = schema.safeParse(undefined);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([FafsaErrorCode.REQUIRED]);
    }
  });

  it('rejects null with REQUIRED', () => {
    const result = schema.safeParse(null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([FafsaErrorCode.REQUIRED]);
    }
  });
});

describe('personName (unwrapped — not required at this level)', () => {
  const schema = personName(FieldType.FIRST_NAME);

  it('allows undefined', () => {
    expect(schema.safeParse(undefined).success).toBe(true);
  });

  it('trims a provided value', () => {
    const result = schema.safeParse('  Doe  ');
    expect(result.success && result.data).toBe('Doe');
  });

  it('accepts a name with an accented letter, a hyphen, and an apostrophe', () => {
    expect(schema.safeParse('José').success).toBe(true);
    expect(schema.safeParse('Mary-Jane').success).toBe(true);
    expect(schema.safeParse("O'Brien").success).toBe(true);
  });

  it('rejects a name containing a digit with INVALID_NAME_FORMAT', () => {
    const result = schema.safeParse('Jane2');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.INVALID_NAME_FORMAT,
      ]);
    }
  });

  it('rejects a name containing a symbol with INVALID_NAME_FORMAT', () => {
    const result = schema.safeParse('Jane@');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.INVALID_NAME_FORMAT,
      ]);
    }
  });
});

describe('ssn (unwrapped)', () => {
  const schema = ssn(FieldType.SSN);

  it('accepts a properly formatted SSN', () => {
    expect(schema.safeParse('123-45-6789').success).toBe(true);
  });

  it('allows a blank value — required-ness is layered on separately', () => {
    expect(schema.safeParse('').success).toBe(true);
    expect(schema.safeParse(undefined).success).toBe(true);
  });

  it('still validates format when a value is present', () => {
    const result = schema.safeParse('invalid');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.INVALID_SSN_FORMAT,
      ]);
    }
  });
});

describe('required(ssn(...))', () => {
  const schema = required(ssn(FieldType.SSN), FieldType.SSN);

  it('rejects a blank value with REQUIRED, not INVALID_SSN_FORMAT', () => {
    const result = schema.safeParse('');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([FafsaErrorCode.REQUIRED]);
    }
  });

  it('rejects a malformed non-blank SSN with INVALID_SSN_FORMAT', () => {
    const result = schema.safeParse('invalid');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.INVALID_SSN_FORMAT,
      ]);
    }
  });
});

describe('nonNegativeNumber (unwrapped)', () => {
  const schema = nonNegativeNumber(FieldType.PARENT_INCOME);

  it('accepts zero and positive numbers', () => {
    expect(schema.safeParse(0).success).toBe(true);
    expect(schema.safeParse(5000).success).toBe(true);
  });

  it('allows a blank value — required-ness is layered on separately', () => {
    expect(schema.safeParse(undefined).success).toBe(true);
    expect(schema.safeParse(null).success).toBe(true);
  });

  it('still rejects a negative value when present', () => {
    const result = schema.safeParse(-1);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.NEGATIVE_INCOME,
      ]);
    }
  });
});

describe('required(nonNegativeNumber(...))', () => {
  const schema = required(
    nonNegativeNumber(FieldType.STUDENT_INCOME),
    FieldType.STUDENT_INCOME,
  );

  it('rejects a missing value with REQUIRED', () => {
    const result = schema.safeParse(undefined);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([FafsaErrorCode.REQUIRED]);
    }
  });

  it('rejects a negative value with NEGATIVE_INCOME', () => {
    const result = schema.safeParse(-1000);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.NEGATIVE_INCOME,
      ]);
    }
  });
});

describe('positiveInteger (unwrapped)', () => {
  const schema = positiveInteger(
    FieldType.NUMBER_IN_HOUSEHOLD,
    FafsaErrorCode.MIN_HOUSEHOLD_SIZE,
  );

  it('accepts a positive integer', () => {
    expect(schema.safeParse(4).success).toBe(true);
  });

  it('allows a blank value — required-ness is layered on separately', () => {
    expect(schema.safeParse(undefined).success).toBe(true);
  });

  it('rejects a value below 1 with the provided too-small code', () => {
    const result = schema.safeParse(0);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codesOf(result.error.issues)).toEqual([
        FafsaErrorCode.MIN_HOUSEHOLD_SIZE,
      ]);
    }
  });
});
