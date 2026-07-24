import { FafsaErrorCode } from '../shared/error-codes';
import { spouseSchema, spouseDraftSchema } from './spouse.schema';
import { codeAt } from '../../test/zod-issue-helpers';

describe('spouseSchema', () => {
  it('accepts a fully valid spouse', () => {
    expect(
      spouseSchema.safeParse({
        firstName: 'John',
        lastName: 'Smith',
        ssn: '987-65-4321',
      }).success,
    ).toBe(true);
  });

  it('allows an entirely empty object at this level (required-ness enforced by the top-level schema, not here)', () => {
    expect(spouseSchema.safeParse({}).success).toBe(true);
  });

  it('still validates SSN format when a value is present', () => {
    const result = spouseSchema.safeParse({ ssn: 'not-valid' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'ssn')).toBe(
        FafsaErrorCode.INVALID_SSN_FORMAT,
      );
    }
  });

  it('still validates name format when a value is present', () => {
    const result = spouseSchema.safeParse({ firstName: 'John3' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'firstName')).toBe(
        FafsaErrorCode.INVALID_NAME_FORMAT,
      );
    }
  });
});

describe('spouseDraftSchema', () => {
  it('allows an empty draft', () => {
    expect(spouseDraftSchema.safeParse({}).success).toBe(true);
  });
});
