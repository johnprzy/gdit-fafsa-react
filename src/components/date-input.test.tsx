import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { DateInput } from './date-input';

function renderDateInput() {
  return render(
    <FafsaAppProvider>
      <DateInput keypath="studentInfo.dateOfBirth" label="Date of birth" />
    </FafsaAppProvider>,
  );
}

describe('DateInput', () => {
  it('renders with no visible error and aria-invalid false before any interaction', () => {
    renderDateInput();
    const input = screen.getByLabelText('Date of birth');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('blurring empty surfaces the REQUIRED error', async () => {
    const user = userEvent.setup();
    renderDateInput();
    const input = screen.getByLabelText('Date of birth');

    await user.click(input);
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Date of birth is required.');
    const errorSpan = document.getElementById('studentInfo.dateOfBirth-error');
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('shows the STUDENT_TOO_YOUNG error for a birth date under the minimum age', () => {
    // A native date input's underlying DOM value is always ISO
    // (YYYY-MM-DD) regardless of display locale, and jsdom doesn't emulate
    // its segmented keyboard-entry UI — set it directly rather than via
    // userEvent.type().
    renderDateInput();
    const input = screen.getByLabelText('Date of birth');

    fireEvent.change(input, { target: { value: '2020-01-01' } });
    fireEvent.blur(input);

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Student must be at least 14 years old.',
    );
  });

  it('clears the error for a valid birth date at least 14 years old', () => {
    renderDateInput();
    const input = screen.getByLabelText('Date of birth');

    fireEvent.change(input, { target: { value: '2003-05-15' } });
    fireEvent.blur(input);

    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });
});
