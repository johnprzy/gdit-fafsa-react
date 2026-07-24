/**
 * Values + friendly labels for the two status radio groups, colocated the
 * same way `US_STATE_CODES`/`US_STATE_NAMES` are in `us-states.ts` — the
 * schema (`fafsa-application.schema.ts`) imports the value tuples to build
 * its `z.enum()`s, and the UI (`RadioGroup` options in
 * `fafsa-application.tsx`) imports the label maps, so there's exactly one
 * place that knows both "what the valid values are" and "what a user sees
 * for each one," instead of a second hand-written `{ value, label }` pair
 * per option living next to each `<RadioGroup>` call site.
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
