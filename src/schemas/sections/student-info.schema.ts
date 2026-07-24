import { z } from 'zod';
import { FafsaErrorCode } from '../shared/error-codes';
import { FieldType } from '../shared/field-types';
import { ERROR_MESSAGES } from '../shared/error-messages';
import { required, personName, ssn, isBlank } from '../shared/primitives';

const MIN_STUDENT_AGE_YEARS = 14;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function calculateAgeInYears(isoDate: string, asOf: Date): number {
  const dateOfBirth = new Date(`${isoDate}T00:00:00`);
  let age = asOf.getFullYear() - dateOfBirth.getFullYear();
  const hasHadBirthdayThisYear =
    asOf.getMonth() > dateOfBirth.getMonth() ||
    (asOf.getMonth() === dateOfBirth.getMonth() &&
      asOf.getDate() >= dateOfBirth.getDate());
  if (!hasHadBirthdayThisYear) age -= 1;
  return age;
}

const dateOfBirth = z
  .string()
  .nullish()
  .superRefine((value, ctx) => {
    if (isBlank(value)) return;
    const isValidCalendarDate =
      ISO_DATE_PATTERN.test(value!) &&
      !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
    if (!isValidCalendarDate) {
      ctx.addIssue({
        code: 'custom',
        message: ERROR_MESSAGES[FafsaErrorCode.INVALID_DATE_FORMAT](),
        params: { code: FafsaErrorCode.INVALID_DATE_FORMAT },
      });
      return;
    }
    const age = calculateAgeInYears(value!, new Date());
    if (age < MIN_STUDENT_AGE_YEARS) {
      ctx.addIssue({
        code: 'custom',
        message: ERROR_MESSAGES[FafsaErrorCode.STUDENT_TOO_YOUNG](
          MIN_STUDENT_AGE_YEARS,
        ),
        params: { code: FafsaErrorCode.STUDENT_TOO_YOUNG },
      });
    }
  })
  .transform((value) => value?.trim());

export const studentInfoSchema = z.object({
  firstName: required(personName(FieldType.FIRST_NAME), FieldType.FIRST_NAME),
  lastName: required(personName(FieldType.LAST_NAME), FieldType.LAST_NAME),
  ssn: required(ssn(FieldType.SSN), FieldType.SSN),
  dateOfBirth: required(dateOfBirth, FieldType.DATE_OF_BIRTH),
});

export const studentInfoDraftSchema = studentInfoSchema.partial();
