import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FafsaAppProvider } from './fafsa-app-provider';
import { TextInput } from './text-input';

function renderTextInput() {
  return render(
    <FafsaAppProvider>
      <TextInput keypath="studentInfo.firstName" label="First name" />
    </FafsaAppProvider>,
  );
}

describe('TextInput', () => {
  it('renders with no visible error and aria-invalid false before any interaction', () => {
    renderTextInput();
    const input = screen.getByRole('textbox', { name: 'First name' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('flips aria-invalid on blur when left blank, and exposes the reason via aria-describedby', async () => {
    const user = userEvent.setup();
    renderTextInput();
    const input = screen.getByRole('textbox', { name: 'First name' });

    await user.click(input);
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('First name is required.');
    const errorSpan = document.getElementById('studentInfo.firstName-error');
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('shows the INVALID_NAME_FORMAT error and reason for a name containing a digit', async () => {
    const user = userEvent.setup();
    renderTextInput();
    const input = screen.getByRole('textbox', { name: 'First name' });

    await user.type(input, 'Jane2');
    await user.tab();

    expect(input).toHaveAccessibleDescription(
      'First name may only contain letters, spaces, hyphens, and apostrophes.',
    );
  });

  it('clears/never shows an error when blurred with a valid value', async () => {
    const user = userEvent.setup();
    renderTextInput();
    const input = screen.getByRole('textbox', { name: 'First name' });

    await user.type(input, 'Jane');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('the error node is not a second labelling element', () => {
    renderTextInput();
    expect(screen.getAllByLabelText('First name')).toHaveLength(1);
  });

  it('typing into one field and blurring another leaves the first field value unchanged (uncontrolled input)', async () => {
    const user = userEvent.setup();
    render(
      <FafsaAppProvider>
        <TextInput keypath="studentInfo.firstName" label="First name" />
        <TextInput keypath="studentInfo.lastName" label="Last name" />
      </FafsaAppProvider>,
    );
    const firstName = screen.getByRole('textbox', { name: 'First name' });
    const lastName = screen.getByRole('textbox', { name: 'Last name' });

    await user.type(firstName, 'Jane');
    await user.click(lastName);
    await user.tab();

    expect(firstName).toHaveValue('Jane');
  });
});
