# Design Decisions

This document records the engineering decisions made while building the FAFSA
application form, along with the reasoning and trade-offs behind them. It is updated
incrementally as the project progresses.

## Framework/library choices

- **React + TypeScript**, scaffolded with **Vite** (`react-ts` template). Vite gives a
  fast dev server and build with minimal configuration; TypeScript catches data-shape
  and validation-logic errors at compile time, which matters for a form with several
  interdependent required/conditional fields.
- **Jest** + **ts-jest** + **jest-environment-jsdom** as the test runner, explicitly
  requested over alternatives like Vitest. Jest is decoupled from the Vite build
  pipeline — this is expected; the two tools serve different concerns (bundling vs.
  test execution) and are commonly paired this way outside of Vite's own default
  template.
- **React Testing Library** (`@testing-library/react`, `@testing-library/jest-dom`,
  `@testing-library/user-event`) for component tests, since it encourages testing
  through the accessibility tree (roles, labels, accessible names) rather than
  implementation details — which doubles as a lightweight accessibility check.
- **ESLint** (flat config) with `typescript-eslint`, `eslint-plugin-jsx-a11y`, and
  `eslint-plugin-react-hooks`, plus **Prettier** for formatting (`eslint-config-prettier`
  disables any ESLint stylistic rules that would conflict). `eslint-plugin-jsx-a11y` was
  a deliberate choice given the assignment's WCAG 2.1 AA requirement — it catches a
  meaningful subset of accessibility issues (missing labels, invalid ARIA usage, etc.)
  at lint time, before manual testing.
  - Note: Vite's newer `react-ts` template defaults to `oxlint` instead of ESLint.
    `oxlint` was intentionally swapped out for ESLint here because its accessibility
    rule coverage is less mature than `eslint-plugin-jsx-a11y`, which is the priority
    for this project.
  - Semicolons are required at end of statements (`.prettierrc`'s `semi: true`).
    This is a Prettier setting, not an ESLint rule — `eslint-config-prettier`
    already disables ESLint's own stylistic rules (including `semi`) so the two
    tools don't fight over formatting, so Prettier's config is the actual
    source of truth for this and any other formatting convention.
- **pnpm** for dependency management, per project requirement.
- **TypeScript strict mode** (inherited from Vite's strict template baseline —
  `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, etc.)
  to catch bugs early in validation logic.

## Styling approach

- **SCSS with CSS Modules** (`*.module.scss`), compiled by Vite's built-in Sass
  support (just requires the `sass` package installed — no extra plugin). Chosen
  over plain CSS, styled-components, or Tailwind:
  - CSS Modules give each component its own locally-scoped class names
    (`styles.page` compiles to a hashed class), which avoids global naming
    collisions as the form grows into many section components (student info,
    spouse info, household, financial, residence) — each can own its layout/spacing
    rules without needing a BEM-style naming convention to stay collision-free.
  - SCSS adds variables, nesting, and math (e.g. `$spacing-unit * 2`) on top of
    CSS Modules' scoping, without the runtime cost of a CSS-in-JS library — worth
    weighing given the assignment's performance requirement ("form should be
    responsive and feel fast").
- Global, non-component styles (box-sizing reset, base typography, `#root` sizing)
  live in `src/index.scss` and are imported once in `main.tsx`; everything else is
  component-scoped via `<Component>.module.scss` files colocated with their
  component.
- Jest's `moduleNameMapper` maps `.scss`/`.sass` imports to `identity-obj-proxy`
  (configured in `jest.config.cjs`), so `styles.page` resolves to the string
  `'page'` in tests — component tests can assert on class names without needing
  real CSS processing.
- TypeScript recognizes `*.module.scss` imports via the ambient module declarations
  in Vite's `vite/client` types; `tsconfig.jest.json` explicitly includes
  `vite/client` in its `types` array (in addition to `jest`/`node`/jest-dom) so
  `ts-jest` type-checks those imports the same way the Vite build does.

## Validation strategy

- **Zod v4** (`zod` package, runtime dependency) defines the FAFSA application
  data model and all 7 required validation rules as a schema, ahead of any
  form UI. The schema is the single source of truth for what "valid" means;
  the form layer (built later) will call into it rather than duplicating
  rule logic in components.
- **Flat object schema + `.superRefine()`**, not a discriminated union, for
  conditional/cross-field rules (marital status → spouse info, dependency
  status → parent income). A discriminated union would give stronger
  compile-time typing of "spouse required when married," but every field
  needs to be addressable on one shape so the same schema can validate
  partially-filled-in form state field-by-field on blur — a union keyed on
  status would make that awkward. See `src/schemas/fafsa-application.schema.ts`.
- **Rules are implemented as close as possible to where they naturally
  live**, rather than one large top-level refinement:
  - The `age` (student age ≥ 14) and `ssn` (SSN format) rules are
    field-level checks (`src/schemas/sections/student-info.schema.ts`).
  - The `income` (income ≥ 0) and `state` (valid US state) rules are
    field-level checks (`src/schemas/sections/income.schema.ts`,
    `src/schemas/shared/us-states.ts`).
  - The `household` rule (numberInCollege ≤ numberInHousehold) is a
    `.superRefine()` scoped to the household section schema itself, since
    both fields it needs live there
    (`src/schemas/sections/household.schema.ts`).
  - The `parentIncome` (dependent → parent income required) and `spouse`
    (married → spouse info required) rules are the only ones that
    genuinely cross sections, so they're the only ones on the top-level
    schema's `.superRefine()` (`src/schemas/fafsa-application.schema.ts`).
- **Every validation failure carries a machine-readable `FafsaErrorCode`**
  (e.g. `STUDENT_TOO_YOUNG`, `SPOUSE_INFO_REQUIRED`), not just a message
  string (`src/schemas/shared/error-codes.ts`). Every check in the schema is
  written as a custom `ctx.addIssue({ code: 'custom', params: { code } })`
  rather than relying on Zod's built-in issue codes (`too_small`,
  `invalid_type`, etc.), because those built-ins don't carry a `params`
  field at all — using them would mean some failures are taggable and others
  aren't. This lets future UI/tests branch on error _type_ instead of
  string-matching messages, and makes messages easy to change or localize
  later without breaking anything that depends on the failure reason.
- **Required-ness is a wrapper, not a second implementation.** Every field
  primitive in `src/schemas/shared/primitives.ts` (`trimmedString`, `ssn`,
  `nonNegativeNumber`, `positiveInteger`) is written once, tolerant of a
  blank value (never complains about "missing," only validates format when
  something is present). A single generic `required(schema, fieldLabel)`
  wrapper layers the "blank is an error" check on top wherever a field
  happens to be unconditionally required (student SSN, student income,
  state of residence, household counts). Conditionally-required fields
  (spouse info, parent income) reuse the exact same unwrapped primitive and
  are left unwrapped — their required-ness is decided by the cross-section
  refinement instead. Earlier this was a pair of near-duplicate functions
  per field type (`requiredSsn`/`optionalSsn`, etc.) with the same format
  check copy-pasted into both; that meant every rule change had to be kept
  in sync across two implementations by hand. `required()` removes that
  duplication entirely — there's exactly one implementation per field type.
- **Field names are a `FieldType` enum, not raw strings, at every schema
  call site.** `src/schemas/shared/field-types.ts` defines `FieldType`
  (`FIRST_NAME`, `SSN`, `SPOUSE_SSN`, `PARENT_INCOME`, etc. — an `as const`
  object, not a TS `enum`, since this project's `erasableSyntaxOnly`
  tsconfig setting rejects `enum` outright) plus a `fieldLabel(fieldType)`
  lookup. `required()`, `ssn()`, `nonNegativeNumber()`, and
  `positiveInteger()` all take a `FieldType` and look up the friendly name
  internally, instead of every call site spelling out `'Spouse SSN'` (or
  similar) by hand. The `Record<FieldType, string>` label map is exhaustive
  at compile time — adding a `FieldType` without adding its label is a type
  error. Renaming how a field reads to the user (or fixing a typo) is now a
  one-line change in `field-types.ts` instead of a grep across every schema
  file that happens to mention it.
- **Error messages are a typed lookup keyed by `FafsaErrorCode`, not inline
  template literals next to each `ctx.addIssue()` call.**
  `src/schemas/shared/error-messages.ts` defines `ERROR_MESSAGES`, whose
  type (`ErrorMessages`) declares a message-builder function per code —
  most (`REQUIRED`, `INVALID_SSN_FORMAT`, `NEGATIVE_INCOME`,
  `MIN_HOUSEHOLD_SIZE`/`MIN_COLLEGE_SIZE`, `PARENT_INCOME_REQUIRED`,
  `SPOUSE_INFO_REQUIRED`) take the `FieldType` that failed; a few whose
  wording never varies by field (`COLLEGE_EXCEEDS_HOUSEHOLD`,
  `INVALID_STATE`, `INVALID_DATE_FORMAT`) take nothing; `STUDENT_TOO_YOUNG`
  takes the age threshold, so the wording can't drift out of sync with the
  actual comparison in `student-info.schema.ts`. Because it's a plain
  object type (one distinct function type per code) rather than a single
  `Record<FafsaErrorCode, X>`, TypeScript enforces both exhaustiveness
  (every code needs an entry) and correct call-site arity (e.g.
  `ERROR_MESSAGES[FafsaErrorCode.INVALID_STATE](fieldType)` is a compile
  error — that code's builder takes no arguments) at once. Every schema
  function that previously built its own message string now indexes this
  table instead; `params.code` on the emitted issue is unchanged.
- **Draft (progressive) vs. strict (submit-time) schema split.** Every
  section schema has a `.partial()` counterpart (e.g. `studentInfoSchema` /
  `studentInfoDraftSchema`), composed into `fafsaApplicationSchema` (strict)
  and `fafsaApplicationDraftSchema` (draft). Both share the exact same
  cross-field refinement logic — the draft schema isn't a separate set of
  looser rules, it's the same rules applied to however much data exists so
  far:
  - A field the user hasn't reached yet is `undefined`/absent → no error.
  - A field the user has blurred but left blank is present as `""` (or the
    key exists with an empty value) → the same `REQUIRED` error fires
    immediately, matching the assignment's "validate on blur" requirement.
  - A cross-field rule (e.g. `spouse`) fires as soon as its gating field is
    set (`maritalStatus: 'married'`), even if nothing else has been typed
    yet — so switching marital status immediately surfaces "spouse info
    required" rather than waiting until submit.
  - This avoids Zod's deprecated/removed `deepPartial` entirely — each
    section schema is partialed individually before being composed, so no
    "deep" partial helper is needed.
- **`null` and `undefined` are both treated as "not provided."** The
  assignment's own sample "invalid application" JSON uses
  `"parentIncome": null` for a missing value rather than omitting the key —
  every leaf schema is `.nullish()` (not just `.optional()`) so this reads
  as the same `REQUIRED`/conditional-required failure instead of a raw
  type-mismatch, regardless of whether the eventual form state represents
  "empty" as `undefined`, `null`, or `""`.
- `src/schemas/validate.ts` exposes the only two entry points the future
  form layer needs: `parseFafsaApplication` (submit-time gate, strict
  schema), `parseFafsaApplicationDraft` (blur-time, draft schema), and
  `getFieldErrors(result)`, which flattens a failed parse into
  `Record<fieldPath, { code, message }[]>` — keyed by dot-joined path (e.g.
  `"income.parentIncome"`) so a field component can look up its own errors
  and a validation summary can iterate every entry, satisfying the
  assignment's "show which fields have errors in a summary" requirement
  without the UI needing to know anything about Zod's issue shape directly.
- Wiring this schema into actual form components and choosing a state
  management approach (plain state vs. react-hook-form vs. otherwise) is
  intentionally deferred to a follow-up step — this schema was built
  framework-agnostic on purpose so that choice isn't locked in prematurely.
  See `State management` below, still TBD.
- Tests: every rule has both a passing and failing case asserting on the
  resulting `FafsaErrorCode` (not just "has an error"), plus the assignment
  PDF's own "Valid Application" / "Invalid Application (Multiple Errors)"
  sample JSON is used verbatim as a fixture in
  `src/schemas/fafsa-application.schema.test.ts` — the invalid sample is
  asserted to produce all 7 of the specific problems the assignment calls
  out by name.

## Accessibility approach

_TBD — to be documented once form components and ARIA/keyboard behavior are
implemented. Will cover: keyboard navigability, screen reader announcements for
errors/validation state, and accessibility testing approach/tools used._

## State management

_TBD — to be documented once the form's state management approach (local state, form
library, or otherwise) is chosen and implemented._

## Testing strategy

- Test stack established: Jest + ts-jest + jsdom + React Testing Library, with CSS
  imports mocked via `identity-obj-proxy` and static asset imports mocked via a stub
  module (`src/test/fileMock.ts`), configured in `jest.config.cjs`.
- A minimal smoke test (`src/App.test.tsx`) verifies the test pipeline renders a
  component and queries it by accessible role — this pattern (query by role/label,
  not by test ID or CSS selector) will be the default approach for form field tests
  going forward, since it doubles as a check that the markup is accessible.
- `pnpm test` collects code coverage by default (`jest --coverage`, configured in
  `jest.config.cjs`); `pnpm test:watch` skips it to keep local iteration fast.
  Coverage is scoped to `src/**/*.{ts,tsx}`, excluding the app entrypoint
  (`main.tsx`), test setup/helpers, and type declaration files, since those aren't
  meaningful to measure. Reports are written to `coverage/` (text summary in the
  terminal, plus HTML/lcov, gitignored). No coverage thresholds are enforced yet —
  intentionally deferred until there's real validation logic to measure against,
  rather than picking an arbitrary number against the current placeholder component.
- Further test-strategy decisions (how conditional-field validation is tested,
  whether automated accessibility checks like `axe-core` are integrated) are TBD as
  the form is implemented.

## Time spent

1hr 30min - Schema definition and validation logic
