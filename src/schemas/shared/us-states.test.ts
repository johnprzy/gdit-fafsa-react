import { FafsaErrorCode } from './error-codes';
import { usStateSchema, US_STATE_CODES } from './us-states';
import { issueCode } from '../../test/zod-issue-helpers';

describe('usStateSchema (state: valid US state code)', () => {
  it('accepts every code in US_STATE_CODES', () => {
    for (const code of US_STATE_CODES) {
      expect(usStateSchema.safeParse(code).success).toBe(true);
    }
  });

  it('is case-insensitive and trims whitespace', () => {
    const result = usStateSchema.safeParse(' ca ');
    expect(result.success).toBe(true);
    expect(result.success && result.data).toBe('CA');
  });

  it('rejects a missing state with REQUIRED', () => {
    const result = usStateSchema.safeParse('');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(issueCode(result.error.issues[0])).toBe(FafsaErrorCode.REQUIRED);
    }
  });

  it('rejects an invalid state code with INVALID_STATE', () => {
    const result = usStateSchema.safeParse('ZZ');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(issueCode(result.error.issues[0])).toBe(
        FafsaErrorCode.INVALID_STATE,
      );
    }
  });
});
