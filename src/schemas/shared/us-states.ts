import { z } from 'zod';
import { FafsaErrorCode } from './error-codes';
import { FieldType } from './field-types';
import { ERROR_MESSAGES } from './error-messages';
import { required, isBlank } from './primitives';

export const US_STATE_CODES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
  'DC',
] as const;

export type UsStateCode = (typeof US_STATE_CODES)[number];

const US_STATE_CODE_SET: ReadonlySet<string> = new Set(US_STATE_CODES);

const usStateFormat = z
  .string()
  .nullish()
  .superRefine((value, ctx) => {
    if (isBlank(value)) return;
    if (!US_STATE_CODE_SET.has(value!.trim().toUpperCase())) {
      ctx.addIssue({
        code: 'custom',
        message: ERROR_MESSAGES[FafsaErrorCode.INVALID_STATE](),
        params: { code: FafsaErrorCode.INVALID_STATE },
      });
    }
  })
  .transform((value) => value?.trim().toUpperCase() as UsStateCode | undefined);

/**
 * Required-ness is unconditional here since every application needs a
 * state of residence, unlike spouse/parent-income which depend on other
 * fields — so this is the one place `required()` is applied inline rather
 * than left to a section/top-level schema to decide.
 */
export const usStateSchema = required(
  usStateFormat,
  FieldType.STATE_OF_RESIDENCE,
);
