import { useEffect } from 'react';
import { fieldLabel, FieldType } from '../schemas/shared/field-types';
import { US_STATE_CODES, US_STATE_NAMES } from '../schemas/shared/us-states';
import {
  DEPENDENCY_STATUS_VALUES,
  DEPENDENCY_STATUS_LABELS,
  MARITAL_STATUS_VALUES,
  MARITAL_STATUS_LABELS,
} from '../schemas/shared/status-options';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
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
import { focusErrorSummary } from '../utils/focus-error-summary';
import {
  shouldShowSpouseSection,
  shouldShowParentIncomeSection,
} from '../schemas/fafsa-application-visibility';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';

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

  useEffect(() => {
    // role="alert" only announces DOM mutations *after* initial render, so
    // errors seeded by initialData (already present on first paint) need
    // this explicit push, same as a real failed submit (see handleSubmit).
    // Empty deps keeps this to exactly once, so it can't re-fire and
    // duplicate handleSubmit's own call; focusErrorSummary() is already a
    // safe no-op when there's nothing to focus.
    focusErrorSummary();
  }, []);

  const handleSubmit = async () => {
    const succeeded = await attemptSubmit();
    if (!succeeded) {
      // Focus goes to the error summary, not the first invalid field —
      // see the doc comment on ErrorSummary for why.
      focusErrorSummary();
    }
  };

  return (
    // SubmitButton is type="button" with its own onClick, not a submit
    // control, so Enter in a field never submits and native constraint
    // validation (e.g. NumberInput's min) can't hijack focus before React
    // sees the event.
    <form>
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

      <SubmitButton status={status} onClick={handleSubmit} />
    </form>
  );
};

export const FafsaApplication: React.FunctionComponent<{
  /** See the doc comment on `FafsaAppProvider`'s `initialData` prop. */
  initialData?: FafsaApplicationDraft;
}> = ({ initialData }) => {
  return (
    <FafsaAppProvider initialData={initialData}>
      <FafsaApplicationForm />
    </FafsaAppProvider>
  );
};
