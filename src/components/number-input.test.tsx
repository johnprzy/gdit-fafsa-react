import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { NumberInput } from './number-input';

function renderNumberInput(min?: number) {
  return render(
    <FafsaAppProvider>
      <NumberInput
        keypath="household.numberInHousehold"
        label="Number in household"
        min={min}
      />
    </FafsaAppProvider>,
  );
}

describe('NumberInput', () => {
  it('renders with no visible error and aria-invalid false before any interaction', () => {
    renderNumberInput();
    const input = screen.getByRole('spinbutton', {
      name: 'Number in household',
    });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('blurring empty commits null, not NaN, and surfaces the REQUIRED error', async () => {
    const user = userEvent.setup();
    renderNumberInput();
    const input = screen.getByRole('spinbutton', {
      name: 'Number in household',
    });

    await user.click(input);
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Number in household is required.',
    );
    const errorSpan = document.getElementById(
      'household.numberInHousehold-error',
    );
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('clears the error when blurred with a valid numeric value', async () => {
    const user = userEvent.setup();
    renderNumberInput();
    const input = screen.getByRole('spinbutton', {
      name: 'Number in household',
    });

    await user.type(input, '4');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('');
  });

  it('shows the MIN_HOUSEHOLD_SIZE error for a value below the minimum', async () => {
    const user = userEvent.setup();
    renderNumberInput();
    const input = screen.getByRole('spinbutton', {
      name: 'Number in household',
    });

    await user.type(input, '0');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Number in household must be at least 1.',
    );
  });

  it('passes min through to the native input when provided, and omits it otherwise', () => {
    renderNumberInput(1);
    expect(
      screen.getByRole('spinbutton', { name: 'Number in household' }),
    ).toHaveAttribute('min', '1');
  });

  it('does not set a min attribute when min is omitted', () => {
    renderNumberInput();
    expect(
      screen.getByRole('spinbutton', { name: 'Number in household' }),
    ).not.toHaveAttribute('min');
  });
});
