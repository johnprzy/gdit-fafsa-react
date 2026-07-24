import { FafsaErrorCode } from './error-codes';
import { FieldType } from './field-types';
import { ERROR_MESSAGES } from './error-messages';

describe('ERROR_MESSAGES', () => {
  it('has an entry for every FafsaErrorCode', () => {
    for (const code of Object.values(FafsaErrorCode)) {
      expect(ERROR_MESSAGES[code]).toBeInstanceOf(Function);
    }
  });

  it('builds a field-specific message for a FieldMessage code', () => {
    expect(ERROR_MESSAGES[FafsaErrorCode.REQUIRED](FieldType.FIRST_NAME)).toBe(
      'First name is required.',
    );
    expect(
      ERROR_MESSAGES[FafsaErrorCode.SPOUSE_INFO_REQUIRED](FieldType.SPOUSE_SSN),
    ).toBe('Spouse SSN is required when marital status is "Married".');
    expect(
      ERROR_MESSAGES[FafsaErrorCode.INVALID_NAME_FORMAT](FieldType.FIRST_NAME),
    ).toBe(
      'First name may only contain letters, spaces, hyphens, and apostrophes.',
    );
  });

  it('builds a fixed message for a FixedMessage code, ignoring field identity', () => {
    expect(ERROR_MESSAGES[FafsaErrorCode.INVALID_STATE]()).toBe(
      'Enter a valid two-letter US state code (e.g. CA, NY).',
    );
    expect(ERROR_MESSAGES[FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD]()).toBe(
      'Number in college cannot exceed number in household.',
    );
  });

  it('builds the age message from whatever threshold is passed in', () => {
    expect(ERROR_MESSAGES[FafsaErrorCode.STUDENT_TOO_YOUNG](14)).toBe(
      'Student must be at least 14 years old.',
    );
  });
});
