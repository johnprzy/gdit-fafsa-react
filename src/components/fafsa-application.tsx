import { fieldLabel, FieldType } from '../schemas/shared/field-types';
import { FafsaAppProvider } from './fafsa-app-provider';
import { TextInput } from './text-input';
import { NumberInput } from './number-input';
import { DateInput } from './date-input';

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
          <legend>Household Information</legend>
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
          <NumberInput
            keypath="income.studentIncome"
            label={fieldLabel(FieldType.STUDENT_INCOME)}
            min={0}
          />
          <NumberInput
            keypath="income.parentIncome"
            label={fieldLabel(FieldType.PARENT_INCOME)}
            min={0}
          />
        </fieldset>
      </form>
    </FafsaAppProvider>
  );
};
