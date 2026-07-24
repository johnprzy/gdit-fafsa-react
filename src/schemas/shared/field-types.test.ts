import { FieldType, fieldLabel } from './field-types';

describe('fieldLabel', () => {
  it('returns a non-empty label for every FieldType member', () => {
    for (const fieldType of Object.values(FieldType)) {
      expect(fieldLabel(fieldType).length).toBeGreaterThan(0);
    }
  });

  it('returns the expected label for a couple of representative fields', () => {
    expect(fieldLabel(FieldType.SSN)).toBe('SSN');
    expect(fieldLabel(FieldType.SPOUSE_SSN)).toBe('Spouse SSN');
    expect(fieldLabel(FieldType.NUMBER_IN_HOUSEHOLD)).toBe(
      'Number in household',
    );
  });
});
