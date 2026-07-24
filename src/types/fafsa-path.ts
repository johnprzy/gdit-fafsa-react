import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { Path, PathValue, PathOfType } from './path';

export type FafsaPath = Path<FafsaApplicationDraft>;
export type { PathValue };

/**
 * Every path whose value is assignable to `V`, already instantiated
 * against this project's draft type — the generic building block behind
 * `TextPath`/`NumberPath` below, and reused directly by components (e.g.
 * `RadioGroupProps`) that need to constrain a `keypath` prop by an
 * options-array-derived value type rather than a single fixed union.
 */
export type FafsaPathOfType<V> = PathOfType<FafsaApplicationDraft, V>;

export type TextPath = FafsaPathOfType<string>;
export type NumberPath = FafsaPathOfType<number>;

/**
 * Manually maintained, not derived: dateOfBirth is a plain ISO string,
 * indistinguishable at the type level from the other string fields. Add
 * to this union by hand if a second date field appears.
 */
export type DatePath = 'studentInfo.dateOfBirth';
