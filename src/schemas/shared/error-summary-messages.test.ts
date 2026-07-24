import { errorSummaryHeading } from './error-summary-messages';

describe('errorSummaryHeading', () => {
  it('uses singular wording for exactly one problem', () => {
    expect(errorSummaryHeading(1)).toBe(
      'There is 1 problem with your submission',
    );
  });

  it('uses plural wording for more than one problem', () => {
    expect(errorSummaryHeading(2)).toBe(
      'There are 2 problems with your submission',
    );
    expect(errorSummaryHeading(5)).toBe(
      'There are 5 problems with your submission',
    );
  });
});
