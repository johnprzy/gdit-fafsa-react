/**
 * Values + labels for the two status radio groups, colocated like
 * `US_STATE_CODES`/`US_STATE_NAMES` in `us-states.ts` — the schema imports
 * the value tuples for its `z.enum()`s, the UI imports the label maps, so
 * one place owns both instead of a duplicated `{ value, label }` per
 * `<RadioGroup>` call site.
 */

export const DEPENDENCY_STATUS_VALUES = ['dependent', 'independent'] as const;
export type DependencyStatusValue = (typeof DEPENDENCY_STATUS_VALUES)[number];

export const MARITAL_STATUS_VALUES = ['single', 'married'] as const;
export type MaritalStatusValue = (typeof MARITAL_STATUS_VALUES)[number];

/**
 * `Record<DependencyStatusValue, string>` forces this to stay exhaustive
 * at compile time — same reasoning as `FIELD_LABELS` in `field-types.ts`
 * and `US_STATE_NAMES` in `us-states.ts`.
 */
export const DEPENDENCY_STATUS_LABELS: Record<DependencyStatusValue, string> = {
  dependent: 'Dependent',
  independent: 'Independent',
};

export const MARITAL_STATUS_LABELS: Record<MaritalStatusValue, string> = {
  single: 'Single',
  married: 'Married',
};
