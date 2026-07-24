import { FafsaErrorCode } from '../shared/error-codes';
import { incomeSchema, incomeDraftSchema } from './income.schema';
import { codeAt } from '../../test/zod-issue-helpers';

describe('incomeSchema', () => {
  it('accepts valid income values, including zero', () => {
    expect(
      incomeSchema.safeParse({ studentIncome: 0, parentIncome: 65000 }).success,
    ).toBe(true);
  });

  it('allows parentIncome to be omitted at this level (conditional rule lives elsewhere)', () => {
    expect(incomeSchema.safeParse({ studentIncome: 5000 }).success).toBe(true);
  });

  it('income: rejects negative studentIncome with NEGATIVE_INCOME', () => {
    const result = incomeSchema.safeParse({ studentIncome: -1000 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'studentIncome')).toBe(
        FafsaErrorCode.NEGATIVE_INCOME,
      );
    }
  });

  it('income: rejects negative parentIncome with NEGATIVE_INCOME', () => {
    const result = incomeSchema.safeParse({
      studentIncome: 0,
      parentIncome: -1,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'parentIncome')).toBe(
        FafsaErrorCode.NEGATIVE_INCOME,
      );
    }
  });

  it('rejects a missing studentIncome with REQUIRED', () => {
    const result = incomeSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(codeAt(result.error.issues, 'studentIncome')).toBe(
        FafsaErrorCode.REQUIRED,
      );
    }
  });
});

describe('incomeDraftSchema', () => {
  it('does not error when nothing has been entered yet', () => {
    expect(incomeDraftSchema.safeParse({}).success).toBe(true);
  });
});
