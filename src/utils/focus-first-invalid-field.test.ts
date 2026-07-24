import { focusFirstInvalidField } from './focus-first-invalid-field';

describe('focusFirstInvalidField', () => {
  it('focuses the first element with data-invalid="true" in document order', () => {
    document.body.innerHTML = `
      <input id="a" />
      <input id="b" data-invalid="true" />
      <input id="c" data-invalid="true" />
    `;

    focusFirstInvalidField();

    expect(document.activeElement?.id).toBe('b');
  });

  it('does nothing when no element is marked invalid', () => {
    document.body.innerHTML = `<input id="a" />`;

    focusFirstInvalidField();

    expect(document.activeElement).not.toBe(document.getElementById('a'));
  });
});
