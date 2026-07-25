import { focusErrorSummary } from './focus-error-summary';

describe('focusErrorSummary', () => {
  it('focuses the element marked data-error-summary', () => {
    document.body.innerHTML = `
      <input id="a" />
      <div id="summary" data-error-summary tabindex="-1"></div>
    `;

    focusErrorSummary();

    expect(document.activeElement?.id).toBe('summary');
  });

  it('does nothing when the summary is not rendered', () => {
    document.body.innerHTML = `<input id="a" />`;

    focusErrorSummary();

    expect(document.activeElement).not.toBe(document.getElementById('a'));
  });
});
