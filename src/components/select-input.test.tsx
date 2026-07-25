import { render, screen, fireEvent } from '@testing-library/react';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { SelectInput } from './select-input';
import { US_STATE_CODES, US_STATE_NAMES } from '../schemas/shared/us-states';

// `SelectInputProps`'s `keypath` is typed as `FafsaPathOfType<V>` — the set
// of paths whose *entire* value domain is covered by `V`. A subset of
// states (e.g. just CA/NY) wouldn't satisfy that for `stateOfResidence`
// (a 51-member union), so the fixture has to be the complete option list,
// same as the real call site in fafsa-application.tsx.
const STATE_OPTIONS = US_STATE_CODES.map((code) => ({
  value: code,
  label: US_STATE_NAMES[code],
}));

function renderStateSelect() {
  return render(
    <FafsaAppProvider>
      <SelectInput
        keypath="stateOfResidence"
        label="State of legal residence"
        options={STATE_OPTIONS}
      />
    </FafsaAppProvider>,
  );
}

describe('SelectInput', () => {
  it('renders with the placeholder selected and no visible error before any interaction', () => {
    renderStateSelect();
    const select = screen.getByRole('combobox', {
      name: 'State of legal residence',
    });

    expect(select).toHaveValue('');
    expect(select).toHaveAttribute('aria-invalid', 'false');
    expect(select).toHaveAccessibleDescription('');
  });

  it('lists every option plus the disabled placeholder', () => {
    renderStateSelect();
    expect(
      screen.getByRole('option', { name: 'Select an option' }),
    ).toBeDisabled();
    expect(screen.getByRole('option', { name: 'California' })).toHaveValue(
      'CA',
    );
    expect(screen.getByRole('option', { name: 'New York' })).toHaveValue('NY');
  });

  it('blurring while still on the placeholder surfaces the REQUIRED error', () => {
    renderStateSelect();
    const select = screen.getByRole('combobox', {
      name: 'State of legal residence',
    });

    fireEvent.blur(select);

    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAccessibleDescription(
      'State of legal residence is required.',
    );
    const errorSpan = document.getElementById('stateOfResidence-error');
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('selecting a valid option and blurring clears the error', () => {
    renderStateSelect();
    const select = screen.getByRole('combobox', {
      name: 'State of legal residence',
    });

    fireEvent.change(select, { target: { value: 'CA' } });
    fireEvent.blur(select);

    expect(select).toHaveValue('CA');
    expect(select).toHaveAttribute('aria-invalid', 'false');
    expect(select).toHaveAccessibleDescription('');
  });

  it('surfaces the REQUIRED error again if a valid selection is changed back to the placeholder', () => {
    renderStateSelect();
    const select = screen.getByRole('combobox', {
      name: 'State of legal residence',
    });

    fireEvent.change(select, { target: { value: 'CA' } });
    fireEvent.change(select, { target: { value: '' } });
    fireEvent.blur(select);

    expect(select).toHaveAccessibleDescription(
      'State of legal residence is required.',
    );
  });
});
