import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import {
  shouldShowSpouseSection,
  shouldShowParentIncomeSection,
} from './fafsa-application-visibility';

describe('shouldShowSpouseSection', () => {
  it('is false for a completely empty app', () => {
    expect(shouldShowSpouseSection({})).toBe(false);
  });

  it('is true while married, even with no spouse data yet', () => {
    expect(shouldShowSpouseSection({ maritalStatus: 'married' })).toBe(true);
  });

  it('is false while single with no spouse data', () => {
    expect(shouldShowSpouseSection({ maritalStatus: 'single' })).toBe(false);
  });

  it.each([
    ['firstName', { firstName: 'Jane' }],
    ['lastName', { lastName: 'Smith' }],
    ['ssn', { ssn: '123-45-6789' }],
  ])(
    'stays true once switched back to single if spouse.%s still has data',
    (_field, spouse) => {
      const app: FafsaApplicationDraft = { maritalStatus: 'single', spouse };
      expect(shouldShowSpouseSection(app)).toBe(true);
    },
  );

  it('is false once single and every spouse field is actually empty', () => {
    const app: FafsaApplicationDraft = {
      maritalStatus: 'single',
      spouse: { firstName: '', lastName: '', ssn: '' },
    };
    expect(shouldShowSpouseSection(app)).toBe(false);
  });
});

describe('shouldShowParentIncomeSection', () => {
  it('is false for a completely empty app', () => {
    expect(shouldShowParentIncomeSection({})).toBe(false);
  });

  it('is true while dependent, even with no parent income entered yet', () => {
    expect(
      shouldShowParentIncomeSection({ dependencyStatus: 'dependent' }),
    ).toBe(true);
  });

  it('is false while independent with no parent income data', () => {
    expect(
      shouldShowParentIncomeSection({ dependencyStatus: 'independent' }),
    ).toBe(false);
  });

  it('stays true once switched back to independent if parentIncome is still a real number', () => {
    const app: FafsaApplicationDraft = {
      dependencyStatus: 'independent',
      income: { parentIncome: 65000 },
    };
    expect(shouldShowParentIncomeSection(app)).toBe(true);
  });

  it('treats 0 as real entered data, not as blank', () => {
    const app: FafsaApplicationDraft = {
      dependencyStatus: 'independent',
      income: { parentIncome: 0 },
    };
    expect(shouldShowParentIncomeSection(app)).toBe(true);
  });

  it('is false once independent and parentIncome was touched but left blank (stored as null)', () => {
    // NumberInput commits `null`, not `undefined`, for a touched-but-blank
    // field (see number-input.tsx) — the runtime value can be `null` even
    // though the type says `number | undefined`.
    const app = {
      dependencyStatus: 'independent',
      income: { parentIncome: null },
    } as unknown as FafsaApplicationDraft;
    expect(shouldShowParentIncomeSection(app)).toBe(false);
  });
});
