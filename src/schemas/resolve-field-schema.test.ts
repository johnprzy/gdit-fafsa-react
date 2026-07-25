import { resolveFieldSchema, isFieldRequired } from './resolve-field-schema';
import type { FafsaApplicationDraft } from './fafsa-application.schema';
import type { FafsaPath } from '../types/fafsa-path';

describe('resolveFieldSchema', () => {
  it.each([
    'studentInfo.firstName',
    'studentInfo.lastName',
    'studentInfo.ssn',
    'studentInfo.dateOfBirth',
    'dependencyStatus',
    'maritalStatus',
    'household.numberInHousehold',
    'household.numberInCollege',
    'income.studentIncome',
    'stateOfResidence',
  ] as const)('reports "%s" as required', (keypath) => {
    expect(resolveFieldSchema(keypath).required).toBe(true);
  });

  it.each(['spouse.firstName', 'spouse.lastName', 'spouse.ssn', 'income.parentIncome'] as const)(
    'reports "%s" as not required on its own — its requiredness is conditional',
    (keypath) => {
      expect(resolveFieldSchema(keypath).required).toBe(false);
    },
  );

  it('returns the resolved schema node so a caller can introspect it further', () => {
    const { schema } = resolveFieldSchema('studentInfo.firstName');
    expect(schema.safeParse('Jane').success).toBe(true);
    expect(schema.safeParse(null).success).toBe(false);
  });

  it('throws for an unrecognized top-level section', () => {
    expect(() => resolveFieldSchema('bogusSection' as FafsaPath)).toThrow(
      'No schema found for keypath "bogusSection".',
    );
  });

  it('throws for an unrecognized leaf within a valid section', () => {
    expect(() =>
      resolveFieldSchema('studentInfo.bogusField' as FafsaPath),
    ).toThrow('No schema found for keypath "studentInfo.bogusField".');
  });

  it('throws when a leaf key is given for a section that is not an object and has nothing left to unwrap', () => {
    // maritalStatus is itself a scalar leaf field (required().transform()),
    // not a section object — a two-segment path through it has no object to
    // land on, so this is a different failure than "field not found".
    expect(() =>
      resolveFieldSchema('maritalStatus.foo' as FafsaPath),
    ).toThrow(
      'Expected an object schema, found a schema with no way to unwrap to one.',
    );
  });
});

describe('isFieldRequired', () => {
  const emptyDraft: FafsaApplicationDraft = {};

  it('is true for an unconditionally-required field regardless of the rest of the form', () => {
    expect(isFieldRequired('studentInfo.firstName', emptyDraft)).toBe(true);
  });

  it('is false for spouse fields until maritalStatus is "married"', () => {
    expect(isFieldRequired('spouse.firstName', emptyDraft)).toBe(false);
    expect(
      isFieldRequired('spouse.firstName', { maritalStatus: 'single' }),
    ).toBe(false);
  });

  it('is true for spouse fields once maritalStatus is "married"', () => {
    expect(
      isFieldRequired('spouse.firstName', { maritalStatus: 'married' }),
    ).toBe(true);
    expect(
      isFieldRequired('spouse.lastName', { maritalStatus: 'married' }),
    ).toBe(true);
    expect(
      isFieldRequired('spouse.ssn', { maritalStatus: 'married' }),
    ).toBe(true);
  });

  it('is false for parentIncome until dependencyStatus is "dependent"', () => {
    expect(isFieldRequired('income.parentIncome', emptyDraft)).toBe(false);
    expect(
      isFieldRequired('income.parentIncome', {
        dependencyStatus: 'independent',
      }),
    ).toBe(false);
  });

  it('is true for parentIncome once dependencyStatus is "dependent"', () => {
    expect(
      isFieldRequired('income.parentIncome', {
        dependencyStatus: 'dependent',
      }),
    ).toBe(true);
  });
});
