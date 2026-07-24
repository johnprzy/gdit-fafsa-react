import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import type { UsStateCode } from '../schemas/shared/us-states';
import type { FafsaPath, PathValue, TextPath, NumberPath } from './fafsa-path';

/**
 * Path/PathValue are compile-time-only utilities — there's nothing to
 * assert with expect() at runtime. This file's real assertion is that it
 * compiles at all: ts-jest type-checks every file it transforms, so a
 * broken Path/PathValue change fails this "test" the moment it stops
 * compiling. The types below only resolve to `true` if the equality holds.
 */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Expect<T extends true> = T;

export type _NestedNumberLeaf = Expect<
  Equal<
    PathValue<FafsaApplicationDraft, 'household.numberInHousehold'>,
    number | undefined
  >
>;

export type _TopLevelStringLeaf = Expect<
  Equal<
    PathValue<FafsaApplicationDraft, 'stateOfResidence'>,
    UsStateCode | undefined
  >
>;

export type _NestedStringLeaf = Expect<
  Equal<
    PathValue<FafsaApplicationDraft, 'studentInfo.firstName'>,
    string | undefined
  >
>;

export type _FullPathUnion = Expect<
  Equal<
    FafsaPath,
    | 'studentInfo.firstName'
    | 'studentInfo.lastName'
    | 'studentInfo.ssn'
    | 'studentInfo.dateOfBirth'
    | 'dependencyStatus'
    | 'maritalStatus'
    | 'spouse.firstName'
    | 'spouse.lastName'
    | 'spouse.ssn'
    | 'household.numberInHousehold'
    | 'household.numberInCollege'
    | 'income.studentIncome'
    | 'income.parentIncome'
    | 'stateOfResidence'
  >
>;

export type _NumberPathUnion = Expect<
  Equal<
    NumberPath,
    | 'household.numberInHousehold'
    | 'household.numberInCollege'
    | 'income.studentIncome'
    | 'income.parentIncome'
  >
>;

export type _TextPathIncludesNames = Expect<
  Equal<Extract<TextPath, 'studentInfo.firstName'>, 'studentInfo.firstName'>
>;

it('type assertions above compile', () => {
  expect(true).toBe(true);
});
