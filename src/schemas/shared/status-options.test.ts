import {
  DEPENDENCY_STATUS_VALUES,
  DEPENDENCY_STATUS_LABELS,
  MARITAL_STATUS_VALUES,
  MARITAL_STATUS_LABELS,
} from './status-options';

describe('DEPENDENCY_STATUS_LABELS', () => {
  it('has a non-empty label for every DEPENDENCY_STATUS_VALUES member', () => {
    for (const value of DEPENDENCY_STATUS_VALUES) {
      expect(DEPENDENCY_STATUS_LABELS[value].length).toBeGreaterThan(0);
    }
  });

  it('returns the expected labels', () => {
    expect(DEPENDENCY_STATUS_LABELS.dependent).toBe('Dependent');
    expect(DEPENDENCY_STATUS_LABELS.independent).toBe('Independent');
  });
});

describe('MARITAL_STATUS_LABELS', () => {
  it('has a non-empty label for every MARITAL_STATUS_VALUES member', () => {
    for (const value of MARITAL_STATUS_VALUES) {
      expect(MARITAL_STATUS_LABELS[value].length).toBeGreaterThan(0);
    }
  });

  it('returns the expected labels', () => {
    expect(MARITAL_STATUS_LABELS.single).toBe('Single');
    expect(MARITAL_STATUS_LABELS.married).toBe('Married');
  });
});
