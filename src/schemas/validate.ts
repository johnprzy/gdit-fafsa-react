import type { z } from 'zod';
import {
  fafsaApplicationSchema,
  fafsaApplicationDraftSchema,
} from './fafsa-application.schema';
import type { FafsaErrorCode } from './shared/error-codes';

export interface FieldError {
  code?: FafsaErrorCode;
  message: string;
}

/** Submit-time gate: runs the strict schema against a (hopefully) complete application. */
export function parseFafsaApplication(data: unknown) {
  return fafsaApplicationSchema.safeParse(data);
}

export type ParseFafsaApplicationResult = ReturnType<
  typeof parseFafsaApplication
>;

/** Blur-time / progressive validation: runs against whatever has been filled in so far. */
export function parseFafsaApplicationDraft(data: unknown) {
  return fafsaApplicationDraftSchema.safeParse(data);
}

/**
 * Flattens a failed parse's issues into a map keyed by dot-joined field
 * path (e.g. "income.parentIncome"), so a field component can look up its
 * own errors and a summary component can iterate every entry. Reads
 * directly from `error.issues` rather than `z.flattenError`/`z.treeifyError`
 * so the shape here doesn't depend on how those utilities group nested
 * paths.
 */
export function getFieldErrors(
  result: { success: true } | { success: false; error: z.ZodError },
): Record<string, FieldError[]> {
  if (result.success) return {};

  const fieldErrors: Record<string, FieldError[]> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.');
    const code =
      issue.code === 'custom'
        ? (issue.params?.code as FafsaErrorCode | undefined)
        : undefined;
    const existing = fieldErrors[path] ?? [];
    fieldErrors[path] = [...existing, { code, message: issue.message }];
  }
  return fieldErrors;
}
