import type { z } from 'zod';
import type { FafsaErrorCode } from '../schemas/shared/error-codes';

/**
 * Only `$ZodIssueCustom` (code: "custom") carries `params`, so reading it
 * off the wider `$ZodIssue` union needs a narrowing check first — these
 * helpers centralize that so individual test files don't have to.
 */
export function issueCode(issue: z.core.$ZodIssue): FafsaErrorCode | undefined {
  return issue.code === 'custom'
    ? (issue.params as { code?: FafsaErrorCode } | undefined)?.code
    : undefined;
}

export function codesOf(
  issues: readonly z.core.$ZodIssue[],
): (FafsaErrorCode | undefined)[] {
  return issues.map(issueCode);
}

export function codeAt(
  issues: readonly z.core.$ZodIssue[],
  path: string,
): FafsaErrorCode | undefined {
  const issue = issues.find((candidate) => candidate.path.join('.') === path);
  return issue ? issueCode(issue) : undefined;
}
