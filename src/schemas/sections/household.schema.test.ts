import { FafsaErrorCode } from '../shared/error-codes';
import { householdSchema, householdDraftSchema } from './household.schema';
import { codeAt } from '../../test/zod-issue-helpers';

describe('householdSchema', () => {
  it('accepts a valid household', () => {
    const result = householdSchema.safeParse({
      numberInHousehold: 4,
      numberInCollege: 1,
    });
    expect(result.success).toBe(true);
  });

  it('rejects numberInHousehold < 1 with MIN_HOUSEHOLD_SIZE', () => {
    const result = householdSchema.safeParse({
      numberInHousehold: 0,
      numberInCollege: 0,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'numberInHousehold')).toBe(
        FafsaErrorCode.MIN_HOUSEHOLD_SIZE,
      );
    }
  });

  it('rejects numberInCollege < 1 with MIN_COLLEGE_SIZE', () => {
    const result = householdSchema.safeParse({
      numberInHousehold: 2,
      numberInCollege: 0,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'numberInCollege')).toBe(
        FafsaErrorCode.MIN_COLLEGE_SIZE,
      );
    }
  });

  it('household: rejects numberInCollege > numberInHousehold with COLLEGE_EXCEEDS_HOUSEHOLD', () => {
    const result = householdSchema.safeParse({
      numberInHousehold: 2,
      numberInCollege: 5,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'numberInCollege')).toBe(
        FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD,
      );
    }
  });

  it('household: allows numberInCollege === numberInHousehold', () => {
    const result = householdSchema.safeParse({
      numberInHousehold: 3,
      numberInCollege: 3,
    });
    expect(result.success).toBe(true);
  });
});

describe('householdDraftSchema', () => {
  it('does not error when nothing has been entered yet', () => {
    expect(householdDraftSchema.safeParse({}).success).toBe(true);
  });

  it('still applies the cross-field rule once both fields are present', () => {
    const result = householdDraftSchema.safeParse({
      numberInHousehold: 1,
      numberInCollege: 2,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'numberInCollege')).toBe(
        FafsaErrorCode.COLLEGE_EXCEEDS_HOUSEHOLD,
      );
    }
  });

  it('does not apply the cross-field rule when only one side is present', () => {
    const result = householdDraftSchema.safeParse({ numberInHousehold: 2 });
    expect(result.success).toBe(true);
  });
});
