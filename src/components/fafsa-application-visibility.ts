import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';

/**
 * Stays visible once married, *or* once any spouse field already has
 * data — even after switching back to single. Hiding never clears stored
 * data (see `ShowWhen`), and that leftover data is still what would
 * submit; keeping the section visible and editable surfaces that instead
 * of hiding it silently.
 */
export function shouldShowSpouseSection(app: FafsaApplicationDraft): boolean {
  return (
    app.maritalStatus === 'married' ||
    Boolean(app.spouse?.firstName || app.spouse?.lastName || app.spouse?.ssn)
  );
}

/**
 * Same reasoning as `shouldShowSpouseSection`. `typeof ... === 'number'`,
 * not a nullish check, since a touched-then-cleared field stores `null`,
 * not `undefined` — the type check is what distinguishes "a real number,
 * including 0" from either "never touched" or "cleared."
 */
export function shouldShowParentIncomeSection(
  app: FafsaApplicationDraft,
): boolean {
  return (
    app.dependencyStatus === 'dependent' ||
    typeof app.income?.parentIncome === 'number'
  );
}
