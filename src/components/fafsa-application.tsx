import { fieldLabel, FieldType } from '../schemas/shared/field-types';
import { US_STATE_CODES, US_STATE_NAMES } from '../schemas/shared/us-states';
import {
  DEPENDENCY_STATUS_VALUES,
  DEPENDENCY_STATUS_LABELS,
  MARITAL_STATUS_VALUES,
  MARITAL_STATUS_LABELS,
} from '../schemas/shared/status-options';
import { FafsaAppProvider } from './fafsa-app-provider';
import { TextInput } from './text-input';
import { NumberInput } from './number-input';
import { CurrencyInput } from './currency-input';
import { DateInput } from './date-input';
import { RadioGroup } from './radio-group';
import { SelectInput } from './select-input';
import { ShowWhen } from './show-when';
import { SubmitButton } from './submit-button';
import { ErrorSummary } from './error-summary';
import { useSubmitFafsaApplication } from '../hooks/use-submit-fafsa-application';
import { focusFirstInvalidField } from '../utils/focus-first-invalid-field';
import {
  shouldShowSpouseSection,
  shouldShowParentIncomeSection,
} from './fafsa-application-visibility';

const STATE_OPTIONS = US_STATE_CODES.map((code) => ({
  value: code,
  label: US_STATE_NAMES[code],
}));

const DEPENDENCY_STATUS_OPTIONS = DEPENDENCY_STATUS_VALUES.map((value) => ({
  value,
  label: DEPENDENCY_STATUS_LABELS[value],
}));

const MARITAL_STATUS_OPTIONS = MARITAL_STATUS_VALUES.map((value) => ({
  value,
  label: MARITAL_STATUS_LABELS[value],
}));

/**
 * The actual form markup, rendered as a child of `FafsaAppProvider` so
 * `useSubmitFafsaApplication` (which needs `FafsaAppContext`) can be
 * called here — a component can't consume the context of a provider it
 * renders itself, only one rendered underneath it.
 */
const FafsaApplicationForm: React.FunctionComponent = () => {
  const { status, attemptSubmit } = useSubmitFafsaApplication();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    const succeeded = await attemptSubmit(event);
    if (!succeeded) {
      // attemptSubmit only decides success/failure; moving focus in
      // response is this component's own job, not the submit hook's —
      // it's the one that knows how the form is actually laid out.
      focusFirstInvalidField();
    }
  };

  return (
    // noValidate: without it, the browser's own native constraint
    // validation (triggered here by NumberInput's `min` attribute) runs
    // *before* our onSubmit handler ever sees the event — if any field
    // fails a native constraint, the browser blocks the submit event
    // entirely and focuses whatever it considers the first native-invalid
    // field itself, bypassing handleSubmit/attemptSubmit/
    // focusFirstInvalidField completely. That's a real bug, not
    // hypothetical: a negative student income (fails native `min`) and an
    // invalid date of birth (no native constraint violated at all, since
    // "too young" isn't expressible as an HTML attribute) together meant
    // the browser's own validation intercepted the submit and jumped to
    // student income — skipping right past date of birth, which comes
    // first in the form and *should* have been focused first. `min` is
    // still only ever meant as a soft UX hint (arrow-key stepping floor),
    // never a substitute for the schema (see the comment on it in
    // field-props.ts) — `noValidate` is what actually keeps that true,
    // by making sure native validation can't block or redirect submission
    // on its own.
    <form onSubmit={handleSubmit} noValidate>
      <ErrorSummary />
      <fieldset>
        <legend>Student Info</legend>
        <TextInput
          keypath="studentInfo.firstName"
          label={fieldLabel(FieldType.FIRST_NAME)}
        />
        <TextInput
          keypath="studentInfo.lastName"
          label={fieldLabel(FieldType.LAST_NAME)}
        />
        <TextInput
          keypath="studentInfo.ssn"
          label={fieldLabel(FieldType.SSN)}
        />
        <DateInput
          keypath="studentInfo.dateOfBirth"
          label={fieldLabel(FieldType.DATE_OF_BIRTH)}
        />
      </fieldset>

      <fieldset>
        <legend>Residence</legend>
        <SelectInput
          keypath="stateOfResidence"
          label={fieldLabel(FieldType.STATE_OF_RESIDENCE)}
          options={STATE_OPTIONS}
        />
      </fieldset>
      <fieldset>
        <legend>Household Information</legend>
        <RadioGroup
          keypath="maritalStatus"
          legend={fieldLabel(FieldType.MARITAL_STATUS)}
          options={MARITAL_STATUS_OPTIONS}
        />
        <ShowWhen when={shouldShowSpouseSection} label="Spouse information">
          <fieldset>
            <legend>Spouse Information</legend>
            <TextInput
              keypath="spouse.firstName"
              label={fieldLabel(FieldType.SPOUSE_FIRST_NAME)}
            />
            <TextInput
              keypath="spouse.lastName"
              label={fieldLabel(FieldType.SPOUSE_LAST_NAME)}
            />
            <TextInput
              keypath="spouse.ssn"
              label={fieldLabel(FieldType.SPOUSE_SSN)}
            />
          </fieldset>
        </ShowWhen>
        <NumberInput
          keypath="household.numberInHousehold"
          label={fieldLabel(FieldType.NUMBER_IN_HOUSEHOLD)}
          min={1}
        />
        <NumberInput
          keypath="household.numberInCollege"
          label={fieldLabel(FieldType.NUMBER_IN_COLLEGE)}
          min={1}
        />
      </fieldset>
      <fieldset>
        <legend>Financial Information</legend>
        <RadioGroup
          keypath="dependencyStatus"
          legend={fieldLabel(FieldType.DEPENDENCY_STATUS)}
          options={DEPENDENCY_STATUS_OPTIONS}
        />
        <CurrencyInput
          keypath="income.studentIncome"
          label={fieldLabel(FieldType.STUDENT_INCOME)}
        />
        <ShowWhen
          when={shouldShowParentIncomeSection}
          label={fieldLabel(FieldType.PARENT_INCOME)}
        >
          <CurrencyInput
            keypath="income.parentIncome"
            label={fieldLabel(FieldType.PARENT_INCOME)}
          />
        </ShowWhen>
      </fieldset>

      <SubmitButton status={status} />
    </form>
  );
};

export const FafsaApplication: React.FunctionComponent = () => {
  return (
    <FafsaAppProvider>
      <FafsaApplicationForm />
    </FafsaAppProvider>
  );
};
