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
import { DateInput } from './date-input';
import { RadioGroup } from './radio-group';
import { SelectInput } from './select-input';
import { ShowWhen } from './show-when';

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

export const FafsaApplication: React.FunctionComponent = () => {
  return (
    <FafsaAppProvider>
      <form>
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
          <ShowWhen
            when={(app) => app.maritalStatus === 'married'}
            label="Spouse information"
          >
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
          <NumberInput
            keypath="income.studentIncome"
            label={fieldLabel(FieldType.STUDENT_INCOME)}
            min={0}
          />
          <ShowWhen
            when={(app) => app.dependencyStatus === 'dependent'}
            label={fieldLabel(FieldType.PARENT_INCOME)}
          >
            <NumberInput
              keypath="income.parentIncome"
              label={fieldLabel(FieldType.PARENT_INCOME)}
              min={0}
            />
          </ShowWhen>
        </fieldset>
      </form>
    </FafsaAppProvider>
  );
};
