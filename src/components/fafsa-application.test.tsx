import { render, screen, fireEvent, act } from '@testing-library/react';
import { FafsaApplication } from './fafsa-application';

describe('FafsaApplication', () => {
  it('renders pre-filled from initialData, showing conditional sections implied by that data, with every problem surfaced immediately', () => {
    render(
      <FafsaApplication
        initialData={{
          studentInfo: { firstName: 'Jane', ssn: 'not-a-valid-ssn' },
          maritalStatus: 'married',
          dependencyStatus: 'dependent',
        }}
      />,
    );

    expect(screen.getByRole('textbox', { name: 'First name' })).toHaveValue(
      'Jane',
    );
    // maritalStatus: 'married' in the seeded data is enough on its own to
    // show the spouse section, via the same shouldShowSpouseSection logic
    // that already handles this for data entered through the form —
    // seeded data isn't treated as a special case.
    expect(
      screen.getByRole('textbox', { name: 'Spouse first name' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Parent income' }),
    ).toBeInTheDocument();

    // Every problem is visible immediately — the invalid SSN that was
    // provided, a required field (last name) that was never provided at
    // all, and the summary listing both — without the user having to
    // reach any field or attempt a submit first.
    const summary = screen.getByRole('alert');
    expect(summary).toBeInTheDocument();
    const ssnInput = screen.getByRole('textbox', { name: 'SSN' });
    expect(ssnInput).toHaveAttribute('aria-invalid', 'true');
    expect(ssnInput).toHaveAccessibleDescription(
      'SSN must be in the format XXX-XX-XXXX.',
    );
    expect(
      screen.getByRole('button', { name: 'Last name is required.' }),
    ).toBeInTheDocument();
    // Focus also moves to the summary, same as a real failed submit —
    // role="alert" alone never announces content already present at
    // initial render (screen readers only pick up genuine post-load
    // mutations), so an explicit focus move is the only reliable way a
    // VoiceOver user actually hears about a profile loaded incomplete.
    expect(document.activeElement).toBe(summary);
  });

  it('keeps every other still-invalid seeded field errored after fixing just one of them, exactly as a real failed submit would', () => {
    render(
      <FafsaApplication
        initialData={{ studentInfo: { ssn: 'not-a-valid-ssn' } }}
      />,
    );
    const ssnInput = screen.getByRole('textbox', { name: 'SSN' });
    const firstNameInput = screen.getByRole('textbox', {
      name: 'First name',
    });

    expect(firstNameInput).toHaveAccessibleDescription(
      'First name is required.',
    );

    fireEvent.change(ssnInput, { target: { value: '123-45-6789' } });
    fireEvent.blur(ssnInput);

    expect(ssnInput).toHaveAttribute('aria-invalid', 'false');
    // The regression this guards against: without hasAttemptedSubmit
    // already true from seed time, fixing SSN would fall back to the
    // draft schema and silently clear every other still-blank field's
    // error, including first name's.
    expect(firstNameInput).toHaveAccessibleDescription(
      'First name is required.',
    );
  });

  it('does not steal focus on load when no initialData is given', () => {
    render(<FafsaApplication />);

    expect(document.activeElement).toBe(document.body);
  });

  it('does not steal focus on load when initialData is already fully valid', () => {
    render(
      <FafsaApplication
        initialData={{
          studentInfo: {
            firstName: 'Jane',
            lastName: 'Smith',
            ssn: '123-45-6789',
            dateOfBirth: '2003-05-15',
          },
          dependencyStatus: 'independent',
          maritalStatus: 'single',
          household: { numberInHousehold: 4, numberInCollege: 1 },
          income: { studentIncome: 5000 },
          stateOfResidence: 'CA',
        }}
      />,
    );

    // hasAttemptedSubmit is still true (see createInitialFafsaAppState),
    // but ErrorSummary renders nothing when there are no entries, so
    // focusErrorSummary() has nothing to find and focus — confirms that
    // no-op path doesn't throw or land focus somewhere unexpected.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus to the error summary when submitting an empty form', async () => {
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

    // Focus goes to the summary itself, not straight to the first invalid
    // field — the user gets the full picture up front, then jumps to
    // whichever problem they choose via that entry's click handler.
    const summary = screen.getByRole('alert');
    expect(document.activeElement).toBe(summary);
    const lastNameEntry = screen.getByRole('button', {
      name: 'Last name is required.',
    });
    expect(summary).toContainElement(lastNameEntry);

    fireEvent.click(lastNameEntry);
    const lastNameInput = screen.getByRole('textbox', { name: 'Last name' });
    expect(document.activeElement).toBe(lastNameInput);
    expect(lastNameInput).toHaveAccessibleDescription('Last name is required.');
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
      // to; this is the branch focusErrorSummary's own tests can't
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

  it('surfaces every invalid field in the error summary, whether or not it has a native HTML constraint of its own', async () => {
    // studentInfo.dateOfBirth has no native constraint able to express
    // "too young" at all (that's a business rule, not an HTML attribute),
    // while household.numberInHousehold does have a native `min` (a UX
    // hint only — see field-props.ts) in addition to the schema's own
    // MIN_HOUSEHOLD_SIZE check. This used to matter a lot more: an
    // earlier, `<form onSubmit>`-based version of this app let the
    // browser's native constraint validation intercept the submit event
    // before React ever saw it, redirecting focus to whichever field
    // *it* considered first-invalid and skipping our own error summary
    // for fields (like date of birth) it didn't understand. With no
    // submit-type control anywhere in the form now (see SubmitButton),
    // that interception can't happen at all — this just confirms both
    // kinds of field still show up correctly regardless.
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

    const summary = screen.getByRole('alert');
    expect(document.activeElement).toBe(summary);
    expect(
      screen.getByRole('button', {
        name: 'Student must be at least 14 years old.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Number in household must be at least 1.',
      }),
    ).toBeInTheDocument();
  });
});
