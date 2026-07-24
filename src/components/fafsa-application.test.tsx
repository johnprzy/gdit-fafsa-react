import { render, screen, fireEvent, act } from '@testing-library/react';
import { FafsaApplication } from './fafsa-application';

describe('FafsaApplication', () => {
  it('moves focus to the first invalid field when submitting an empty form', async () => {
    render(<FafsaApplication />);

    // handleSubmit awaits attemptSubmit before deciding whether to move
    // focus — `await` always defers its continuation to a microtask, even
    // for an already-resolved value, so the focus-jump runs *after* this
    // click event finishes, not during it. `act`'s async form flushes
    // that microtask before the assertions below run.
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Submit Application' }),
      );
    });

    // studentInfo.firstName is the first field in the rendered form, so
    // it's where a completely blank submission should land focus.
    const firstNameInput = screen.getByRole('textbox', {
      name: 'First name',
    });
    expect(document.activeElement).toBe(firstNameInput);
    expect(firstNameInput).toHaveAccessibleDescription(
      'First name is required.',
    );

    // The error summary is additive, not a replacement for the focus
    // jump above — it lists every problem at once, and clicking any one
    // entry jumps straight to that field via data-field/focusField.
    const summary = screen.getByRole('alert');
    const lastNameEntry = screen.getByRole('button', {
      name: 'Last name is required.',
    });
    expect(summary).toContainElement(lastNameEntry);
    fireEvent.click(lastNameEntry);
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Last name' }),
    );
  });

  it('submits successfully and does not move focus anywhere when the whole form is valid', async () => {
    jest.useFakeTimers();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();

    try {
      render(<FafsaApplication />);

      const fillText = (label: string, value: string) => {
        const input = screen.getByRole('textbox', { name: label });
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
      };
      const fillNumber = (label: string, value: string) => {
        const input = screen.getByRole('spinbutton', { name: label });
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
      };

      fillText('First name', 'Jane');
      fillText('Last name', 'Smith');
      fillText('SSN', '123-45-6789');
      const dobInput = screen.getByLabelText('Date of birth');
      fireEvent.change(dobInput, { target: { value: '2003-05-15' } });
      fireEvent.blur(dobInput);
      fireEvent.click(screen.getByRole('radio', { name: 'Independent' }));
      fireEvent.click(screen.getByRole('radio', { name: 'Single' }));
      fillNumber('Number in household', '4');
      fillNumber('Number in college', '1');
      // Student income is a CurrencyInput (type="text"), same role as the
      // plain text fields above, not a spinbutton.
      fillText('Student income', '5000');
      const stateSelect = screen.getByRole('combobox', {
        name: 'State of legal residence',
      });
      fireEvent.change(stateSelect, { target: { value: 'CA' } });
      fireEvent.blur(stateSelect);

      const firstNameInput = screen.getByRole('textbox', {
        name: 'First name',
      });

      await act(async () => {
        fireEvent.click(
          screen.getByRole('button', { name: 'Submit Application' }),
        );
      });

      // No focus jump — nothing was invalid, so there was nothing to jump
      // to; this is the branch focusFirstInvalidField's own tests can't
      // exercise on their own, since it depends on the whole submit flow
      // actually succeeding.
      expect(document.activeElement).not.toBe(firstNameInput);
      // Nothing was invalid, so the summary has nothing to show.
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          studentInfo: expect.objectContaining({ firstName: 'Jane' }),
          stateOfResidence: 'CA',
        }),
      );

      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      expect(
        screen.getByText('Application submitted successfully.'),
      ).toBeInTheDocument();
    } finally {
      consoleLogSpy.mockRestore();
      jest.useRealTimers();
    }
  });

  it('keeps the spouse section visible after switching back to single if spouse data was entered', () => {
    render(<FafsaApplication />);

    fireEvent.click(screen.getByRole('radio', { name: 'Married' }));
    const spouseFirstNameInput = screen.getByRole('textbox', {
      name: 'Spouse first name',
    });
    fireEvent.change(spouseFirstNameInput, { target: { value: 'John' } });
    fireEvent.blur(spouseFirstNameInput);

    fireEvent.click(screen.getByRole('radio', { name: 'Single' }));

    // Still rendered — the leftover spouse.firstName is exactly what
    // would be submitted right now, so hiding it would leave the user
    // unaware of what they're about to send (see
    // fafsa-application-visibility.ts).
    expect(
      screen.getByRole('textbox', { name: 'Spouse first name' }),
    ).toHaveValue('John');
  });

  it('keeps the parent income field visible after switching back to independent if a value was entered', () => {
    render(<FafsaApplication />);

    fireEvent.click(screen.getByRole('radio', { name: 'Dependent' }));
    const parentIncomeInput = screen.getByRole('textbox', {
      name: 'Parent income',
    });
    fireEvent.change(parentIncomeInput, { target: { value: '65000' } });
    fireEvent.blur(parentIncomeInput);

    fireEvent.click(screen.getByRole('radio', { name: 'Independent' }));

    expect(screen.getByRole('textbox', { name: 'Parent income' })).toHaveValue(
      '$65,000.00',
    );
  });

  it('moves focus to the first invalid field in DOM order, not whichever one the browser would natively flag first (regression)', async () => {
    // Regression test: NumberInput sets a native `min` attribute (a UX
    // hint — see field-props.ts), which enables the browser's own native
    // constraint validation. Without `noValidate` on the form, a native
    // constraint violation (household.numberInHousehold, which has
    // `min={1}`) blocks the submit event before React's onSubmit ever
    // runs, and the browser jumps focus to *its own* idea of the first
    // invalid field instead — skipping right past studentInfo.dateOfBirth,
    // which has no native constraint able to express "too young" at all,
    // even though it comes first in the form and is exactly as invalid.
    // (Student/parent income moved to CurrencyInput, a type="text" field
    // with no native constraint of its own — household counts are the
    // only fields left with a native `min`, so they're what exercises this
    // now.)
    render(<FafsaApplication />);

    const fillText = (label: string, value: string) => {
      const input = screen.getByRole('textbox', { name: label });
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };
    const fillNumber = (label: string, value: string) => {
      const input = screen.getByRole('spinbutton', { name: label });
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };

    fillText('First name', 'Jane');
    fillText('Last name', 'Smith');
    fillText('SSN', '123-45-6789');
    // Invalid: too young — no native HTML constraint can express this.
    const dobInput = screen.getByLabelText('Date of birth');
    fireEvent.change(dobInput, { target: { value: '2020-01-01' } });
    fireEvent.blur(dobInput);
    fireEvent.click(screen.getByRole('radio', { name: 'Independent' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Single' }));
    // Invalid: below the native min={1} (and the schema's own
    // MIN_HOUSEHOLD_SIZE check).
    fillNumber('Number in household', '0');
    fillNumber('Number in college', '0');
    fillText('Student income', '5000');
    const stateSelect = screen.getByRole('combobox', {
      name: 'State of legal residence',
    });
    fireEvent.change(stateSelect, { target: { value: 'CA' } });
    fireEvent.blur(stateSelect);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Submit Application' }),
      );
    });

    expect(document.activeElement).toBe(dobInput);
  });
});
