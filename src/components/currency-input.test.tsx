import { render, screen, fireEvent } from '@testing-library/react';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { CurrencyInput } from './currency-input';

function renderCurrencyInput() {
  return render(
    <FafsaAppProvider>
      <CurrencyInput keypath="income.studentIncome" label="Student income" />
    </FafsaAppProvider>,
  );
}

describe('CurrencyInput', () => {
  it('renders with no visible error and aria-invalid false before any interaction', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
    expect(input).toHaveValue('');
  });

  it('blurring empty commits null and surfaces the REQUIRED error', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.focus(input);
    fireEvent.blur(input);

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Student income is required.');
    const errorSpan = document.getElementById('income.studentIncome-error');
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('formats a valid value as currency on blur and clears the error', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '5000' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('$5,000.00');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('shows the NEGATIVE_INCOME error for a negative value, still formatted as currency', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '-1000' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('-$1,000.00');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Student income cannot be negative.',
    );
  });

  it('strips a typed dollar sign and thousands separators before parsing', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '$1,234.56' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('$1,234.56');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('shows the raw unformatted number while focused, then reformats on blur', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '5000' } });
    fireEvent.blur(input);
    expect(input).toHaveValue('$5,000.00');

    fireEvent.focus(input);
    expect(input).toHaveValue('5000');

    fireEvent.blur(input);
    expect(input).toHaveValue('$5,000.00');
  });

  it('displays a typed letter while the field is still focused', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '500a' } });

    expect(input).toHaveValue('500a');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('clears the field and shows the REQUIRED error on blur when a letter was entered', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    fireEvent.change(input, { target: { value: '500a' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Student income is required.');
  });

  it('clears the field and shows the REQUIRED error on blur for other unparseable input', () => {
    renderCurrencyInput();
    const input = screen.getByRole('textbox', { name: 'Student income' });

    // Multiple decimal points: no letters, but still not a parseable
    // number by the time it reaches blur.
    fireEvent.change(input, { target: { value: '12.34.56' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Student income is required.');
  });
});
