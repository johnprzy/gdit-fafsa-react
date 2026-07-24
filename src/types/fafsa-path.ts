import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { Path, PathValue, PathOfType } from './path';

export type FafsaPath = Path<FafsaApplicationDraft>;
export type { PathValue };

export type TextPath = PathOfType<FafsaApplicationDraft, string>;
export type NumberPath = PathOfType<FafsaApplicationDraft, number>;

/**
 * Manually maintained, not derived: dateOfBirth is a plain ISO string,
 * indistinguishable at the type level from the other string fields. Add
 * to this union by hand if a second date field appears.
 */
export type DatePath = 'studentInfo.dateOfBirth';
