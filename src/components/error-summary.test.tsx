import { render, screen, fireEvent } from '@testing-library/react';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { TextInput } from './text-input';
import { ErrorSummary } from './error-summary';
import { useField } from '../hooks/use-field';
import { useFafsaAppContext } from '../hooks/use-fafsa-app-context';

/**
 * Mirrors the harness pattern from use-submit-fafsa-application.test.tsx:
 * only firstName/lastName are actually rendered, and "fill rest of form
 * validly" commits every other required field directly through useField,
 * since validateForSubmit always runs the real, full strict schema
 * regardless of which fields happen to be mounted. Trigger Submit calls
 * validateForSubmit directly (not the full useSubmitFafsaApplication
 * flow) since only hasAttemptedSubmit + errors/touched matter here.
 */
function Harness() {
  const { validateForSubmit } = useFafsaAppContext('test');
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
    <>
      <ErrorSummary />
      <TextInput keypath="studentInfo.firstName" label="First name" />
      <TextInput keypath="studentInfo.lastName" label="Last name" />
      <button type="button" onClick={fillRestOfFormValidly}>
        Fill rest of form validly
      </button>
      <button type="button" onClick={() => firstName.commit('Jane')}>
        Fill first name
      </button>
      <button type="button" onClick={() => lastName.commit('Smith')}>
        Fill last name
      </button>
      <button type="button" onClick={() => validateForSubmit()}>
        Trigger submit validation
      </button>
    </>
  );
}

function renderHarness() {
  return render(
    <FafsaAppProvider>
      <Harness />
    </FafsaAppProvider>,
  );
}

describe('ErrorSummary', () => {
  it('renders nothing before any submit attempt, even with a touched, invalid field', () => {
    renderHarness();

    const firstNameInput = screen.getByRole('textbox', { name: 'First name' });
    fireEvent.blur(firstNameInput);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders nothing after a submit attempt when the whole app is valid', () => {
    renderHarness();

    fireEvent.click(screen.getByRole('button', { name: 'Fill first name' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fill last name' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Fill rest of form validly' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Trigger submit validation' }),
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('lists exactly the touched invalid fields, with singular wording for one problem', () => {
    renderHarness();

    fireEvent.click(screen.getByRole('button', { name: 'Fill last name' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Fill rest of form validly' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Trigger submit validation' }),
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('There is 1 problem with your submission');
    expect(
      screen.getByRole('button', { name: 'First name is required.' }),
    ).toBeInTheDocument();
  });

  it('hides again once every error is fixed by hand, even though hasAttemptedSubmit stays true', () => {
    renderHarness();

    fireEvent.click(
      screen.getByRole('button', { name: 'Trigger submit validation' }),
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Fix every invalid field directly, the same way a user would, rather
    // than clicking "Trigger submit validation" again — hasAttemptedSubmit
    // never resets, so this is the only way to reach entries.length === 0
    // without it.
    const firstNameInput = screen.getByRole('textbox', { name: 'First name' });
    fireEvent.change(firstNameInput, { target: { value: 'Jane' } });
    fireEvent.blur(firstNameInput);
    const lastNameInput = screen.getByRole('textbox', { name: 'Last name' });
    fireEvent.change(lastNameInput, { target: { value: 'Smith' } });
    fireEvent.blur(lastNameInput);
    fireEvent.click(
      screen.getByRole('button', { name: 'Fill rest of form validly' }),
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('uses plural wording for multiple problems and lets each entry focus its field', () => {
    renderHarness();

    fireEvent.click(
      screen.getByRole('button', { name: 'Fill rest of form validly' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Trigger submit validation' }),
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'There are 2 problems with your submission',
    );

    const lastNameEntry = screen.getByRole('button', {
      name: 'Last name is required.',
    });
    fireEvent.click(lastNameEntry);

    expect(screen.getByRole('textbox', { name: 'Last name' })).toHaveFocus();
  });
});
