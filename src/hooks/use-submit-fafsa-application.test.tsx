import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { SubmitButton } from '../components/submit-button';
import { TextInput } from '../components/text-input';
import { useField } from './use-field';
import { useSubmitFafsaApplication } from './use-submit-fafsa-application';

/**
 * A minimal harness, not the full `FafsaApplication` form — only
 * `studentInfo.firstName`/`studentInfo.lastName` are actually rendered
 * (enough to prove the shared-state behavior this hook is responsible
 * for); the "fill valid data" button commits every other required field
 * directly through `useField`, since `validateForSubmit` always runs the
 * real, full strict schema regardless of which fields happen to be
 * mounted. Note this harness wires `SubmitButton`'s `onClick` straight to
 * `attemptSubmit`, with no extra focus-management wrapper around it —
 * that wrapper is `fafsa-application.tsx`'s own responsibility, tested
 * separately in `fafsa-application.test.tsx`, not this hook's.
 */
function Harness() {
  const { status, attemptSubmit } = useSubmitFafsaApplication();
  const firstName = useField('studentInfo.firstName');
  const lastName = useField('studentInfo.lastName');
  const ssn = useField('studentInfo.ssn');
  const dob = useField('studentInfo.dateOfBirth');
  const dependency = useField('dependencyStatus');
  const marital = useField('maritalStatus');
  const household = useField('household.numberInHousehold');
  const college = useField('household.numberInCollege');
  const income = useField('income.studentIncome');
  const state = useField('stateOfResidence');

  const fillRestOfFormValidly = () => {
    lastName.commit('Smith');
    ssn.commit('123-45-6789');
    dob.commit('2003-05-15');
    dependency.commit('independent');
    marital.commit('single');
    household.commit(4);
    college.commit(1);
    income.commit(5000);
    state.commit('CA');
  };

  return (
    <form>
      <TextInput keypath="studentInfo.firstName" label="First name" />
      <TextInput keypath="studentInfo.lastName" label="Last name" />
      <button type="button" onClick={fillRestOfFormValidly}>
        Fill rest of form validly
      </button>
      <button type="button" onClick={() => firstName.commit('Jane')}>
        Fill first name
      </button>
      <SubmitButton status={status} onClick={attemptSubmit} />
    </form>
  );
}

function renderHarness() {
  return render(
    <FafsaAppProvider>
      <Harness />
    </FafsaAppProvider>,
  );
}

describe('useSubmitFafsaApplication', () => {
  it('does not simulate an API call when the app is invalid, and stays idle', () => {
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();

    try {
      renderHarness();

      fireEvent.click(
        screen.getByRole('button', { name: 'Submit Application' }),
      );

      expect(consoleLogSpy).not.toHaveBeenCalled();
      expect(
        screen.getByRole('button', { name: 'Submit Application' }),
      ).not.toBeDisabled();
      expect(screen.getByRole('status')).toHaveTextContent('');
    } finally {
      consoleLogSpy.mockRestore();
    }
  });

  it('keeps every other still-invalid field visibly errored after fixing just one of them (regression)', () => {
    renderHarness();

    fireEvent.click(screen.getByRole('button', { name: 'Submit Application' }));

    const firstNameInput = screen.getByRole('textbox', {
      name: 'First name',
    });
    const lastNameInput = screen.getByRole('textbox', { name: 'Last name' });
    expect(firstNameInput).toHaveAccessibleDescription(
      'First name is required.',
    );
    expect(lastNameInput).toHaveAccessibleDescription('Last name is required.');

    // Fix just the first field, through its own real input, the same way
    // a user would.
    fireEvent.change(firstNameInput, { target: { value: 'Jane' } });
    fireEvent.blur(firstNameInput);

    expect(firstNameInput).toHaveAccessibleDescription('');
    // The bug this guards against: SET_VALUE used to always re-validate
    // with the *draft* schema, which treats every other still-untouched
    // field as "not yet provided" rather than "invalid" — silently
    // clearing every other field's error the instant any one field
    // changed.
    expect(lastNameInput).toHaveAccessibleDescription('Last name is required.');
  });

  it('simulates an API call, logs the parsed data, and reports success after the delay when the app is valid', async () => {
    jest.useFakeTimers();
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();

    try {
      renderHarness();

      fireEvent.click(screen.getByRole('button', { name: 'Fill first name' }));
      fireEvent.click(
        screen.getByRole('button', { name: 'Fill rest of form validly' }),
      );

      const submitButton = screen.getByRole('button', {
        name: 'Submit Application',
      });
      fireEvent.click(submitButton);

      expect(
        screen.getByRole('button', { name: 'Submitting…' }),
      ).toBeDisabled();
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          studentInfo: expect.objectContaining({ firstName: 'Jane' }),
          stateOfResidence: 'CA',
        }),
      );
      expect(screen.getByRole('status')).toHaveTextContent('Submitting application...');

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: 'Submit Application' }),
        ).not.toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent(
          'Application submitted successfully.',
        );
      }, {
        timeout: 5000
      });
      
    } finally {
      consoleLogSpy.mockRestore();
      jest.useRealTimers();
    }
  });
});
