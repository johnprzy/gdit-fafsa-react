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
  'DC',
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
] as const;

export type UsStateCode = (typeof US_STATE_CODES)[number];

const US_STATE_CODE_SET: ReadonlySet<string> = new Set(US_STATE_CODES);

/**
 * Full names for the state-of-residence dropdown's option labels — the
 * schema/validation logic above only ever needs the 2-letter code, but a
 * real form shouldn't ask a user to recognize their state from a bare
 * postal abbreviation. `Record<UsStateCode, string>` keeps this exhaustive
 * at compile time, same as `FIELD_LABELS` in `field-types.ts`.
 */
export const US_STATE_NAMES: Record<UsStateCode, string> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DC: 'District of Columbia',
  DE: 'Delaware',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
};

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
