/**
 * The error summary's heading text, kept alongside this app's other
 * user-facing copy (see error-messages.ts, field-types.ts) rather than
 * inline in the component that renders it.
 */
export function errorSummaryHeading(problemCount: number): string {
  return problemCount === 1
    ? 'There is 1 problem with your submission'
    : `There are ${problemCount} problems with your submission`;
}
