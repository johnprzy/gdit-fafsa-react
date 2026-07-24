import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';

/**
 * Spouse info stays visible once the user is married, *or* once any
 * spouse field already has data — even after switching back to single.
 * Hiding a section never clears its stored data (see `ShowWhen`), and
 * that leftover data is still exactly what would be submitted if the
 * user hit submit right now; silently hiding it would leave them unaware
 * of what they're about to send. Keeping the section visible (and still
 * editable, so they can clear it themselves) is what actually surfaces
 * that to them.
 */
export function shouldShowSpouseSection(app: FafsaApplicationDraft): boolean {
  return (
    app.maritalStatus === 'married' ||
    Boolean(app.spouse?.firstName || app.spouse?.lastName || app.spouse?.ssn)
  );
}

/**
 * Same reasoning as `shouldShowSpouseSection`, for parent income. `typeof
 * ... === 'number'`, not a nullish check: a number field the user touched
 * and left blank stores `null`, not `undefined` (see the note on
 * `setValue` in `fafsa-app-context.ts`) — checking the type directly
 * distinguishes "a real number was entered, including 0" from either
 * "never touched" or "touched but cleared," both of which should still
 * hide the field once independent/absent. (`parentIncome` itself can
 * never actually be `NaN` — `NumberInput` only ever commits a value the
 * HTML5 number input's own value-sanitization already guarantees is
 * parseable — so this doesn't need to guard against that case.)
 */
export function shouldShowParentIncomeSection(
  app: FafsaApplicationDraft,
): boolean {
  return (
    app.dependencyStatus === 'dependent' ||
    typeof app.income?.parentIncome === 'number'
  );
}
