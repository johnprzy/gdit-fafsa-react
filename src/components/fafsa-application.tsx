import { useEffect } from 'react';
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
import { focusErrorSummary } from '../utils/focus-error-summary';
import {
  shouldShowSpouseSection,
  shouldShowParentIncomeSection,
} from './fafsa-application-visibility';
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
    // ErrorSummary's role="alert" only announces content that changes
    // *after* the page has already loaded — content already present at
    // initial render, however it got there, is never announced by
    // VoiceOver (or any screen reader) on its own; that's true of live
    // regions everywhere, not a bug specific to this app. A real failed
    // submit already works around that by moving focus to the summary
    // explicitly (see handleSubmit below) rather than relying on
    // role="alert" alone — seeded initialData needs that same explicit
    // push, since ErrorSummary can render already-populated on the very
    // first paint. The empty dependency array is what keeps this to
    // exactly once, ever — not a captured "was there an error at mount"
    // flag — so it can't re-fire and duplicate the focusErrorSummary()
    // call handleSubmit already makes itself on a *later*, real submit
    // failure. And focusErrorSummary() is already a safe no-op if
    // there's nothing to focus (no initialData, or already-valid
    // initialData still sets hasAttemptedSubmit, but ErrorSummary itself
    // renders nothing with zero entries), so no separate "are there
    // actually errors" check is needed here either.
    focusErrorSummary();
  }, []);

  const handleSubmit = async () => {
    const succeeded = await attemptSubmit();
    if (!succeeded) {
      // attemptSubmit only decides success/failure; moving focus in
      // response is this component's own job, not the submit hook's —
      // it's the one that knows how the form is actually laid out. Focus
      // goes to the error summary, not straight to the first invalid
      // field — see the doc comment on ErrorSummary for why.
      focusErrorSummary();
    }
  };

  return (
    // No onSubmit, no submit-type control anywhere below — SubmitButton
    // is deliberately type="button" with its own onClick={handleSubmit},
    // so pressing Enter in a field never submits the form (with no
    // submit-type control for the browser's implicit-submission-on-Enter
    // behavior to activate, it simply doesn't happen). This also sidesteps
    // a real bug an earlier onSubmit-based version of this form hit: a
    // native `min` attribute (NumberInput's UX-hint-only stepping floor —
    // see field-props.ts) enables the browser's own constraint validation,
    // which used to block the submit event and redirect focus to whatever
    // *it* considered the first invalid field before React ever saw the
    // event — skipping our own error summary entirely for a field with no
    // native-expressible constraint (e.g. date of birth's age check). With
    // no native submission path left at all, that interception can't
    // happen regardless.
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
