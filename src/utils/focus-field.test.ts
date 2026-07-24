import { focusField } from './focus-field';

describe('focusField', () => {
  it('focuses the element whose data-field matches the given keypath', () => {
    document.body.innerHTML = `
      <input id="a" data-field="studentInfo.firstName" />
      <input id="b" data-field="studentInfo.lastName" />
    `;

    focusField('studentInfo.lastName');

    expect(document.activeElement?.id).toBe('b');
  });

  it('does nothing when no element matches the keypath', () => {
    document.body.innerHTML = `<input id="a" data-field="studentInfo.firstName" />`;

    focusField('studentInfo.lastName');

    expect(document.activeElement).not.toBe(document.getElementById('a'));
  });
});
