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
- **Mobile experience (320px+, per the assignment's system constraint)**: the
  layout is fluid by construction rather than breakpoint-driven down to
  mobile widths — `.page`'s `max-width: 40rem` with `rem`-based padding, and
  every field's own `width: 100%` (`field-input.module.scss`), mean nothing
  in the form has a fixed pixel width that could force horizontal scrolling
  on a narrow viewport. The one `@media (min-width: 768px)` rule only adds
  extra vertical breathing room on larger screens; nothing is hidden,
  reflowed, or restructured between mobile and desktop — the same single-
  column layout serves both. Radio options (`.radioOption`) are
  `inline-flex` elements, not a `flex` row forcing `nowrap` on their parent,
  so "Single"/"Married" and "Dependent"/"Independent" wrap naturally if a
  viewport is ever narrower than their combined width. `CurrencyInput`'s
  `inputMode="decimal"` and the native `<input type="date">`/`<select>`
  controls (see `State management` below) get the OS's own touch-friendly
  numeric keyboard and native date/option pickers for free, rather than a
  custom widget that would need its own touch-target sizing work. Verified
  by rendering the app inside a `320px`-wide `iframe` (Chrome's own window
  couldn't be resized below its OS-enforced minimum, so this was the
  practical way to pin the viewport exactly) and confirming, at that width:
  no horizontal overflow (`scrollWidth` stayed under `320`) on the base
  form, on the nested Spouse Information fieldset after selecting
  "Married", and on the error summary after a failed submit, where
  multi-line error text wraps instead of overflowing or getting clipped.
  That check also surfaced a real spacing bug: `ErrorSummary`'s list has
  `list-style-type: none` (VoiceOver otherwise announces "bullet" before
  every single error), and without a marker, adjacent entries that wrap to
  multiple lines had nothing separating them and read as one run-on
  paragraph — much more noticeable at 320px, where nearly every entry
  wraps, but not actually mobile-specific. Fixed with `margin-bottom`
  between `<li>` items instead of restoring a marker, which keeps entries
  visually distinct without reintroducing the screen-reader announcement
  the marker was removed to avoid.
- **Per-field errors had the same class of bug, found manually rather than
  by automated checking**: entering an invalid SSN (`123-45`) and blurring
  at a 320px width wrapped `SSN must be in the format XXX-XX-XXXX.` onto a
  second line that rendered directly on top of the next field's label
  ("Date of birth"), not just crowded against it — worse than the error
  summary's run-together text, since it visually obscured real content, not
  just other error text. Root cause and fix are documented in full next to
  `.error` in `Accessibility approach` below (the field's error `<span>`
  used to be `position: absolute` inside a fixed-height reserved margin,
  which is exactly what breaks once wrapped content exceeds that fixed
  height).
- **A third bug from the same 320px pass, this time in `ErrorSummary`
  itself**: each entry is a `<button>` (so it can be a click target — see
  the `ErrorSummary` bullets in `State management` below), and browsers'
  UA stylesheet defaults `<button>` to `text-align: center`. Invisible for
  one-line entries — a `<button>` is shrink-to-fit by default, so there's
  no spare width inside it to center within — but a `<button>` containing
  a message long enough to wrap (again, `SSN must be in the format
XXX-XX-XXXX.` at 320px) grows to the width of its widest line and then
  centers every other line under it, instead of aligning every line to a
  shared left edge. Fixed with an explicit `text-align: left` on `.link`.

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
- **The strict schema's unconditionally-required, object-shaped sections
  (`studentInfo`, `household`, `income`) use `.prefault({})`, not left
  bare.** This surfaced as a real bug while wiring up the submit button,
  not a hypothetical: on a section the user never touched at all, `.app`
  has no key for it, so `z.object()` rejects the resulting `undefined`
  with one generic "expected object, received undefined" issue at the
  _section's own_ path (e.g. `studentInfo`) — it never descends far
  enough to check `firstName`/`lastName`/etc. individually, so none of
  them get a proper `REQUIRED` issue. Since the UI looks up a field's
  errors by its own exact keypath (`studentInfo.firstName`, not
  `studentInfo`), that section-level error was invisible to every field
  component — a user who never touched Student Info at all, then hit
  submit, got no feedback whatsoever on those fields. `.prefault({})`
  substitutes `{}` for a missing section and _then still validates it_
  (unlike `.default()`, which would substitute and skip validation) — the
  substituted `{}` immediately fails each field's own `required()` check,
  producing the normal per-field issues instead of one opaque one. Applied
  only in the strict schema (submit-time); the draft schema's sections
  stay `.optional()` as-is, since "untouched section produces no error at
  all" is exactly the correct behavior for progressive/blur-time
  validation. `spouse`/`income.parentIncome` didn't need this fix — their
  required-ness is entirely conditional and already handled by
  `crossSectionRules`'s own defensive per-field checks
  (`data.spouse ?? {}`), which already produce leaf-level issues
  regardless of whether `spouse` exists at all.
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
  primitive in `src/schemas/shared/primitives.ts` (`personName`, `ssn`,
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
- **Names are validated for format, not just presence — a real bug, not a
  hypothetical.** `firstName`/`lastName` (student and spouse) originally
  used a bare `trimmedString()` that accepted anything, including digits —
  a value like `"Jane2"` passed straight through. `personName(fieldType)`
  replaces it, structured exactly like `ssn()`: a value is only checked
  once it's non-blank (required-ness stays a separate, orthogonal concern
  layered on by `required()`, same as every other primitive here), and its
  pattern (`/^[\p{L}][\p{L}' -]*$/u`) accepts any Unicode letter plus
  spaces/hyphens/apostrophes — so `"José"`, `"Mary-Jane"`, and `"O'Brien"`
  all remain valid — while rejecting digits and other symbols, with a new
  `INVALID_NAME_FORMAT` code/message alongside the others in
  `error-codes.ts`/`error-messages.ts`. `trimmedString()` itself was
  removed rather than left dead code — once both name fields moved to
  `personName()`, it had no remaining call site: every field bound to
  `TextInput` in this schema is either a name or an SSN, and SSNs already
  had their own dedicated format check.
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
- **The same pattern applies to radio option values.**
  `src/schemas/shared/status-options.ts` colocates
  `DEPENDENCY_STATUS_VALUES`/`MARITAL_STATUS_VALUES` (the tuples
  `fafsa-application.schema.ts`'s `z.enum()`s are built from) with
  `DEPENDENCY_STATUS_LABELS`/`MARITAL_STATUS_LABELS` (`Record<Value,
string>`, exhaustive at compile time, same as `FIELD_LABELS` above) —
  mirroring how `US_STATE_CODES`/`US_STATE_NAMES` are already colocated in
  `us-states.ts`. `fafsa-application.tsx` builds each `RadioGroup`'s
  `options` prop by mapping the value tuple through the label lookup
  (`DEPENDENCY_STATUS_VALUES.map(value => ({ value, label:
DEPENDENCY_STATUS_LABELS[value] }))`), the same way it already built the
  state dropdown's options — rather than a second, hand-written `{ value,
label }` pair sitting next to each `<RadioGroup>` call site that could
  drift out of sync with the schema's own `z.enum()` values (e.g. a typo'd
  `'marreid'` in the options array would silently never match anything the
  schema accepts).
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
  See `State management` below.
- **A blank value must be committed as `''`/`null`, never `undefined`, once
  a field has been touched.** This surfaced while wiring the schema into
  real inputs (see `State management`): `.partial()` wraps every draft
  field in `z.optional()`, which short-circuits on `undefined` without
  running the field's own checks at all — by design, so an
  untouched/never-rendered field doesn't error. But that means a field a
  user visited and left blank must commit something the schema still
  delegates into: `''` for string-typed fields (a valid `string`, still
  caught by the inner `isBlank()` check) or `null` for number-typed fields
  (can't use `''` there without a type mismatch, but `.nullish()` already
  accepts `null` explicitly). `undefined` is reserved for "never touched."
- **Field requiredness is exposed to the UI through a schema-introspecting
  resolver, not a parallel hand-maintained list.**
  `src/schemas/resolve-field-schema.ts`'s `resolveFieldSchema(keypath)` walks
  `fafsaApplicationSchema.shape` down to the leaf named by `keypath`
  (unwrapping `.prefault()`/`.optional()` section wrappers via `.unwrap()`
  until it reaches a real `z.ZodObject`) and determines requiredness by
  probing `schema.safeParse(null)` and checking whether the resulting
  issue's `params.code` is `REQUIRED`, rather than inspecting Zod's own
  `ZodOptional`/`ZodNullable` wrappers directly. That indirection is
  necessary, not stylistic: every leaf schema in this codebase is
  `.nullish()` regardless of whether the field is actually required (see
  `required()`'s own doc comment above) — requiredness is a business rule
  layered on top via a `superRefine`, so it can only be observed by
  triggering that check, not read off Zod's native optionality. `null`, not
  `undefined`, is the probe specifically because the *draft* schema wraps an
  already-required field in a further outer `.optional()` (see the
  draft/strict split above), which would swallow an `undefined` probe
  before it ever reached the inner `required()` check but passes `null`
  through unchanged.
- **Conditionally-required fields (spouse info, parent income) needed a
  second, dynamic check — `isFieldRequired(keypath, data)`, layered on top
  of the same resolver — reading from a declarative table instead of
  duplicating `crossSectionRules`'s own gating logic.** Originally
  `crossSectionRules` was four hand-written `if` blocks, each pairing a
  gating condition (`maritalStatus === 'married'`,
  `dependencyStatus === 'dependent'`) with its own `ctx.addIssue(...)` call.
  Refactored into `CONDITIONAL_REQUIREMENTS`, an exported array of
  `{ path, fieldType, errorCode, when, getValue }` entries —
  `crossSectionRules` now just loops over it and fires an issue when
  `when(data)` holds and `getValue(data)` is blank, and `isFieldRequired`
  (`resolve-field-schema.ts`) reads the exact same table's `when(data)`
  predicate to decide whether to show a "Required" hint for a field whose
  own schema node isn't statically required. The alternative — a second,
  hand-written `{ 'spouse.firstName': (data) => data.maritalStatus ===
  'married', ... }` map living next to the UI layer — would have meant every
  future conditional rule needed to be added in two places kept in sync by
  hand; a "Required" hint disagreeing with what actually fails on submit
  would be a real, silent bug (a field marked "not required" that a submit
  attempt then rejects). Verified this refactor didn't change validation
  behavior: the existing `fafsa-application.schema.test.ts` suite (the
  7-problems fixture, the entirely-untouched-section fixture, the
  parentIncome/spouse conditional cases) passes unchanged against the
  refactored `crossSectionRules`.
- Tests: every rule has both a passing and failing case asserting on the
  resulting `FafsaErrorCode` (not just "has an error"), plus the assignment
  PDF's own "Valid Application" / "Invalid Application (Multiple Errors)"
  sample JSON is used verbatim as a fixture in
  `src/schemas/fafsa-application.schema.test.ts` — the invalid sample is
  asserted to produce all 7 of the specific problems the assignment calls
  out by name.

## Accessibility approach

This section covers accessibility decisions across every field type built so
far — text/number/date/currency inputs, radio groups, the state dropdown,
and the error summary.

Tested two ways, deliberately not treated as substitutes for each other:
**automated** (Chrome DevTools Lighthouse, accessibility category — which
runs on `axe-core` under the hood, so this also covers what a separate axe
DevTools pass would have checked) scores **100**; and **manual, real
screen-reader testing** (VoiceOver on both macOS Safari and Chrome) across
multiple rounds of the actual rendered form, which is what actually caught
every bug documented below — a proactive-description-announcement quirk
specific to WebKit, a Chrome `:focus-visible` heuristic gap on radio
inputs, a VoiceOver Read-All double-read, and a Chrome-only native
`<input type="date">` value-announcement bug. None of those are things a
static/DOM-level audit like Lighthouse can see: it checks structural
things (contrast ratios, ARIA attribute validity, label associations,
landmark structure), not runtime screen-reader behavior. A 100 is a real,
useful signal — it means nothing structurally obvious was missed — but it
isn't evidence the
form is fully accessible in actual use, which is why the manual testing
below is treated as the more load-bearing of the two.

- **Every field is a real `<label htmlFor>` / `<input id>` pair**, not a
  placeholder-as-label or an ARIA-only association — this is what makes the
  field reachable by its accessible name for both mouse and screen-reader
  users, and is why component tests query fields via
  `getByRole('textbox', { name: ... })`/`getByLabelText(...)` rather than
  test IDs (RTL's own accessibility-first querying doubles as a check that
  the markup is correctly labeled).
- **Errors are wired via `aria-describedby`, not a second label.** The
  scratch version of `TextInput` this was built from put the error text in
  a second `<label>` sharing no `htmlFor` — invalid HTML, and it competes
  with the real label for the input's accessible name. The current version
  uses a plain `<span id="{keypath}-error">`, referenced only through
  `aria-describedby`, so assistive tech announces it as a description, not
  a second name. `aria-describedby` points at the span unconditionally
  (even when it's empty) rather than being added/removed based on error
  state, so a screen reader always has a stable reference to check.
- **`aria-invalid` reflects only _displayed_ errors, not raw validation
  state.** Every field revalidates the whole draft schema on every change
  (see `State management`), but an untouched field never sets
  `aria-invalid="true"` even if the schema would technically flag it blank
  — the hard part, filtering a field's errors down to only what should be
  shown, happens once in the `useField` hook (`displayedErrors`); each
  component just derives its own `aria-invalid` from that array's length.
- **Keyboard navigation and activation come from using real `<input>`
  elements**, not custom-built controls — Tab/Shift+Tab move between
  fields in DOM order (the only order defined so far, since sections are
  rendered top-to-bottom), and text/number/date inputs already have their
  browser-native keyboard behavior (arrow-key stepping, date-segment
  editing) for free.
- **Known testing caveat: macOS Safari, by default, only Tab-stops on
  text fields and links** — it skips buttons, checkboxes, and radio
  buttons entirely unless the user has either System Settings → Keyboard →
  Keyboard Navigation, or Safari → Settings → Advanced → "Press Tab to
  highlight each item on a webpage," turned on. This is a platform/browser
  default, not a bug in this app — confirmed by testing: `RadioGroup`
  renders plain native `<input type="radio">` elements with no `tabIndex`
  overrides, and enabling either setting above makes them reachable by Tab
  immediately. Chrome and Firefox don't have this restriction, which is
  what makes it easy to miss if Safari isn't specifically tested with
  default settings. Worth keeping in mind (and mentioning up front) for
  anyone testing this app's keyboard navigation in Safari.
- **Known testing caveat: VoiceOver on Chrome (not Safari) sometimes
  announces `DateInput`'s value as a nonsensical percentage (e.g. "minus
  9.1 percent") instead of the actual date.** A Chromium-side bug, not
  something in this app's own markup or ARIA — `<input type="date">`'s
  month/day/year picker is rendered internally by the browser as separate
  spin-button segments inside a shadow DOM the page has no access to.
  Each segment is exposed to the accessibility tree with an implicit
  min/max/value range but no `aria-valuetext`; in that situation, some
  VoiceOver/Chrome version combinations announce the segment's position
  as a percentage of its range rather than its actual value, instead of
  falling back to reading the number. The year segment's native range is
  enormous (the HTML date-input spec's bounds go back to year 1), so an
  ordinary year like 2003 lands at a tiny, oddly-rounded percentage —
  occasionally negative, depending on how the browser computes the base —
  rather than anything meaningful. Confirmed as browser-level rather than
  app-level by the same reasoning used for the Safari Tab-stop caveat
  above: a bare `<input type="date">` with no attributes of its own
  reproduces the same behavior in Chrome+VoiceOver. Didn't surface during
  this app's (extensive) Safari/VoiceOver testing, since Safari's native
  date-input implementation doesn't expose picker internals to the
  accessibility tree the same way — a concrete example of why testing
  across more than one browser/AT combination matters, not just one.
  **Not fixed**: fixing it for real would mean replacing the native date
  input with a fully custom one (e.g. three separately labeled
  month/day/year fields, or a text field with format validation) built
  and ARIA-authored entirely by this app, trading the native control's
  free keyboard/mobile-picker behavior for full control over its
  accessibility semantics — judged out of scope for this pass given it's
  a Chromium platform bug rather than a defect in this app's own
  implementation, but documented here as a known, real gap rather than
  silently accepted.
- **`focusField()` landing on a radio group's first option genuinely
  moves focus there (`document.activeElement` is correct), but Chrome
  showed no visible ring at all — a real bug, found by checking in an
  actual browser, not just jsdom.** Confirmed the root cause empirically:
  `document.activeElement.matches(':focus-visible')` evaluated to `false`
  for the radio in this exact scenario (focus moved programmatically, as
  a side effect of clicking a _different_ element — an `ErrorSummary`
  entry), while the identical situation for a text input (`focusField()`
  landing on a text field via its own `ErrorSummary` entry) had
  `:focus-visible` evaluate `true` and showed its usual ring. Chrome's
  `:focus-visible` heuristic is apparently
  stricter for native radio/checkbox controls than for text-like inputs
  in this "focus moved by script, not the direct target of the pointer
  event" case — same underlying mechanism, different outcome per control
  type. Fixed with a plain `:focus` (not `:focus-visible`) rule scoped to
  `.radioOption input` in `field-input.module.scss`, so the ring shows
  regardless of that heuristic. Deliberately not something this project's
  automated tests can cover: `jest.config.cjs` maps every `.scss` import
  to `identity-obj-proxy` (see `Styling approach`), so Jest never sees real
  CSS at all, and jsdom doesn't implement `:focus-visible` heuristics
  realistically either — this was verified the same way the Safari
  Tab-stop caveat above was, by checking in an actual browser (Chrome, via
  browser automation) rather than through the test suite.
- **Per-field error announcement final design: `aria-live="polite"` and
  `aria-describedby={errorId}` are both hardcoded, unconditional, on
  every field's error `<span>`/input — no interaction-tracking, no
  `hasAttemptedSubmit` branching, no `aria-hidden` at all.** Getting here
  took several rounds of real VoiceOver-on-Safari testing that each
  overturned the previous "should work per spec" assumption, worth
  recording so the same over-engineering doesn't get reintroduced later
  by someone reasoning from first principles instead of from what was
  actually observed:
  1. Originally `aria-describedby` was unconditional but there was no
     live region at all — leaving a field never announced its new error
     unless the user manually refocused it, since `aria-describedby` is
     only read on focus, and validation runs on blur, after focus has
     already moved on.
  2. Added unconditional `aria-live="polite"`. This made simple
     arrow-key/quick-nav navigation through the form read "X is
     required" for every blank field as the user passed over it, before
     they'd had any chance to fill anything in — confirmed by testing,
     not assumed.
  3. Gated `aria-live`/`aria-hidden`/`aria-describedby` all behind a
     multi-part `hasInteracted`/`hasAttemptedSubmit` condition
     (`announceErrors`), requiring a whole second piece of context/reducer
     state (`interacted`, parallel to `touched`, with its own `INTERACT`
     action and `interact()` context method) to track whether the user
     had actually typed into a field, not just blurred it. This
     correctly silenced step 2's spam, but went too far: landing directly
     on an already-invalid field (e.g. via quick-nav, or after a failed
     submit) now only announced generic "invalid data" via `aria-invalid`
     instead of the specific reason, since `aria-describedby` was empty
     until the user had personally interacted with that exact field. On
     top of that, `aria-hidden`-gating the span alone didn't even fully
     solve step 2 on its own — WebKit/VoiceOver turned out to proactively
     announce a focused-or-just-blurred input's _computed
     `aria-describedby` text_ when it changes, independent of the
     referenced node's own hidden state (a real, spec-defined exemption:
     accessible name/description computation only checks hidden state
     while recursing through a target's content, not for the
     directly-referenced element itself) — so `aria-describedby` itself
     had to be gated too, not just `aria-hidden`.
  4. Reconsidered from scratch: is the "don't spam an untouched field's
     error" goal from step 2 actually correct, or was it solving the
     wrong problem? A sighted user tabbing through already sees every
     blank required field's red text the instant they leave it, touched
     or not — that's never been treated as a problem. The "spam" was
     really just that information being _unfamiliar_ when read aloud
     during a first exploratory pass, not the information being wrong.
     Decided the touched-gated content itself (already existing,
     unrelated to any of this — see `displayedErrors`) was the only
     gate actually needed: an empty `<span>` has nothing for `aria-live`
     to announce or `aria-describedby` to expose, so hardcoding both
     attributes on _every_ field is safe as long as the underlying text
     stays touched-gated.
  5. Tried adding back a static (not state-dependent) `aria-hidden={true}`
     on the span, reasoning it would stop VoiceOver's Read-All mode from
     also reading the span as its own separate stop (a genuine, confirmed,
     minor duplicate-announcement — "SSN is required" spoken twice in a
     row — that only happens in Read-All, not in ordinary quick-nav, since
     quick-nav skips non-interactive plain-text elements that Read-All
     still visits). **This broke the primary feature entirely** — a
     permanently `aria-hidden` element cannot participate in live-region
     announcements at all, so blurring a field silently stopped announcing
     anything, confirmed by testing. Removed `aria-hidden` entirely rather
     than keep chasing it: the Read-All double-read is a minor,
     accepted cost (it only affects a whole-page skim mode, not the
     actual field-by-field navigation someone uses to fill out the form),
     nowhere near as bad as losing the core "hear it as you leave the
     field" behavior.
     `touched`/`hasInteracted`/`announceErrors`/`interact()`/the `interacted`
     context set/the `INTERACT` reducer action were all removed once step 5
     landed — none of them have any remaining purpose now that every field's
     three relevant ARIA attributes are static. `aria-live` stays
     `"polite"`, not `role="alert"` (`aria-live="assertive"`) — a single
     field's blur error still shouldn't interrupt the way `ErrorSummary`'s
     `role="alert"` does after a failed submit (see below).
- **A field's error `<span>` sits in normal document flow, sized by its own
  content** (`.error` in `field-input.module.scss`) — a later field's
  position shifts only by exactly as much space as the error actually
  needs, no more and no less. **Original design, reversed after a real bug
  report**: the first version wrapped each field in a
  `position: relative` container with a fixed `margin-bottom` sized to fit
  one line of error text, and made the error `<span>` `position: absolute`
  so it rendered inside that already-reserved margin instead of adding new
  height — the goal being that a field's total height stays constant
  whether or not its error is shown, so an error appearing never shifts
  fields below it (content shifting out from under a pointer or a keyboard
  user's focus mid-interaction is a recognized usability/accessibility
  failure mode — WCAG's unexpected-context-change concern — and is
  particularly disruptive for low-vision users zoomed in, who have less
  surrounding context to reorient with after a jump). That version's own
  documented tradeoff was: "a message long enough to wrap past one line
  will visually overlap the next field's label... not yet hit with the
  current message set." It got hit: at a 320px viewport, several real
  messages wrap (`SSN must be in the format XXX-XX-XXXX.` reproduces it —
  enter `123-45`, blur), and the wrapped second line rendered directly on
  top of the next field's label, exactly as anticipated but dismissed as
  not-yet-a-problem. Fixed by letting `.error` participate in normal flow
  instead: an empty `<span>` with a set `line-height` still reserves one
  line's worth of space via its own line box even with no error text, so
  the common case (no error, or a one-line error) looks pixel-identical to
  the old absolutely-positioned version — the zero-layout-shift property is
  preserved for every message that actually fits on one line — but a
  message that wraps now grows the element's real height instead of
  overflowing a fixed one, correctly pushing later fields down instead of
  overlapping them. The remaining, now-honest tradeoff: a field below a
  wrapped error does still shift down, on any viewport narrow enough (or
  message long enough) to wrap — accepted as strictly better than the
  previous silent overlap, and inherent to fitting arbitrary-length text in
  finite width without truncating it.
- **`RadioGroup` groups its options in a `<fieldset>`/`<legend>`**, the
  native HTML pattern for "these controls are one question" — the legend
  is the group's accessible name for free, no extra ARIA needed. Each
  radio's own `aria-describedby` points at the shared error span (same as
  every other field type), but **not `aria-invalid`**: ESLint's
  `jsx-a11y/role-supports-aria-props` correctly flags `aria-invalid` as
  unsupported on `role="radio"` (it's only defined for input-like roles —
  textbox, combobox, spinbutton, etc.), so the group's validity is
  communicated by the description text alone, without a misapplied ARIA
  property.
- **`SelectInput`'s placeholder option is `disabled`, not `hidden`.**
  `hidden` would also remove it from the accessibility tree, which is
  inconsistently honored across screen readers for "the currently-shown
  but unselectable placeholder" case; `disabled` is universally supported,
  at the minor cost of the placeholder staying visible-but-unselectable in
  the list even after a real state is chosen.
- **`ShowWhen` announces its own visibility changes via a persistent
  `role="status"` live region** (`aria-live="polite"` set explicitly too,
  for broader AT compatibility beyond what's implicit in the role) —
  addresses WCAG 2.1 AA 4.1.3 (Status Messages). The subtlety: the live
  region has to already exist in the DOM _before_ the change happens for
  most screen readers to pick it up — one that's created and populated in
  the same paint is unreliable. Since `ShowWhen` itself mounts/unmounts
  `children` (deliberately — a hidden field should be fully out of the tab
  order, not just visually hidden), the announcement can't live inside the
  conditionally-rendered part. So `ShowWhen` renders a small,
  visually-hidden status region _unconditionally_ (it never unmounts) and
  only its text changes, to `"{label} shown"` / `"{label} hidden"`,
  whenever the `when(app)` predicate flips — `label` is a new required
  prop precisely to make that message meaningful ("Spouse information
  shown", not just "shown"). "Polite" (not "assertive") is deliberate: a
  section appearing isn't urgent enough to interrupt whatever the screen
  reader is already announcing.
  - Implementation note: the natural-looking way to compute "did this
    change since last render" — a `useRef` holding the previous value,
    compared and mutated during render — is a real anti-pattern, not just
    a style nitpick, and this project's `eslint-plugin-react-hooks`
    (`react-hooks/refs`) rejects it: reading/writing `ref.current` during
    render isn't guaranteed to be reflected in that same render's output.
    The actual React-endorsed pattern for this ("adjusting state when a
    prop changes") uses `useState` instead — comparing against a state
    value mirroring the previous render's result and calling `setState`
    conditionally, directly in the render body. React bails out and
    re-renders immediately with the update before anything commits to the
    DOM, so it costs one extra render pass, not an extra paint.
- **Focus moves to the error summary, not the first invalid field, on a
  failed submit** — see `State management` below for how
  `validateForSubmit` and `focusErrorSummary` make that possible, and the
  `ErrorSummary` bullets in that same section for why this replaced the
  original first-invalid-field-focus design.
- **`CurrencyInput`'s `type="text"` + `inputMode="decimal"` (instead of
  `type="number"`) changes its accessibility-tree role from `spinbutton` to
  `textbox`** — the tradeoff for being able to display "$5,000.00" at all,
  since a native number input strips any non-digit character, including
  "$" and thousands separators. `inputMode="decimal"` is what keeps a
  numeric-friendly virtual keyboard on mobile despite the underlying
  `type="text"`. See the `CurrencyInput` bullets in `State management` for
  the rest of the reasoning.
- **Screen reader (VoiceOver on macOS Safari) and automated (Lighthouse,
  100/100) testing are both done** — see the intro to this section for
  details and the distinction between what each actually covers. NVDA
  (Windows) was not tested, since development happened entirely on macOS;
  noted as an open gap rather than assumed equivalent to VoiceOver.
- **A "Required" hint is rendered next to every required field's
  label/legend, backed by `aria-required` on the actual control — two
  separate mechanisms for two separate audiences, not one implying the
  other.** The visible hint
  (`<span className={styles.requiredHint} aria-hidden={true}>Required</span>`)
  is `aria-hidden` deliberately: a sighted user reads it directly, but a
  screen reader already gets the same fact from `aria-required` on the
  input/select/radiogroup itself, so leaving the hint un-hidden would risk
  double-announcing "required" — once via the label's own accessible name
  (if nested inside it) and again via `aria-required`'s own semantics. An
  `aria-hidden` descendant is excluded from accessible-name computation
  (the accname spec's own recursion rule), which is what makes it safe to
  nest the hint inside `<label>`/`<legend>` at all without changing any
  `getByRole(..., { name })` query across the existing test suite —
  confirmed by running the full suite unchanged after wiring this in.
  `resolveFieldSchema`/`isFieldRequired` (see `Validation strategy` above)
  are what `useField`'s new `required` field is derived from (see `State
  management` below), so the hint and `aria-required` always agree with
  each other and with what submit would actually reject.
- **`RadioGroup`'s "Required" hint and `aria-required` needed a different
  fix than every other field type — caught in review, not the first pass.**
  The first implementation skipped `aria-required` on `RadioGroup` entirely
  (by analogy with the existing "no `aria-invalid`, unsupported on
  `role="radio"`" reasoning just below) and placed the hint as a sibling
  of `<legend>`, before the row of options — which put "Required" on the
  same visual line as "Single"/"Married" instead of next to the group's own
  label, and left screen readers with no group-level requiredness signal at
  all. Two separate fixes, both from the same root cause: `aria-required`
  is only a supported property of `role="radiogroup"` per the ARIA spec's
  own support matrix — not `role="radio"` on each individual option (the
  same restriction `aria-invalid` already runs into, see below), and not
  the `<fieldset>`'s own implicit `role="group"` either. The `<fieldset>`
  now explicitly overrides its default role to `role="radiogroup"` and
  carries `aria-required={required}` itself; and the hint moved from a
  sibling of `<legend>` to a child of it
  (`<legend>{legend}{required && <span aria-hidden ...>Required</span>}</legend>`)
  — safe to nest now that it's `aria-hidden` (see above) — so it now reads
  "Marital status Required" on the legend's own line instead of floating in
  front of the options. `radio-group.test.tsx`'s
  `getByRole('group', ...)` query was updated to
  `getByRole('radiogroup', ...)` to match the new explicit role.

## State management

Plain React context + `useReducer`, no form library. This section covers
the `FafsaAppProvider`/`useField` layer, every field type built on it —
text/number/date/currency inputs, radio groups, the state dropdown, and the
`ShowWhen` conditional-visibility wrapper — the submit flow, and the error
summary.

- **Fields are addressed by a compile-time-checked dotted keypath**, not a
  bare `string`. `src/types/path.ts` defines a generic `Path<T>`/
  `PathValue<T, P>` pair (deliberately shallow — a leaf, or one level of
  nested object full of leaves, matching this schema's actual 2-level
  shape, not arbitrary depth or arrays) and `src/types/fafsa-path.ts`
  instantiates it against `FafsaApplicationDraft` as `FafsaPath` (every
  valid dot-path, e.g. `'household.numberInHousehold'`) plus
  `TextPath`/`NumberPath`/`DatePath` subsets used to type each input
  component's `keypath` prop. A typo like `'studentInfo.fristName'` is a
  compile error instead of a silent runtime miss (wrong value shown, error
  never displayed). This mirrors the same "make the wrong state
  unrepresentable" instinct as `FieldType`/`FafsaErrorCode` in the schema
  layer, just applied to field addressing instead of field labels.
- **`FafsaAppContext` is split across three files**
  (`fafsa-app-context.ts`, `fafsa-app-reducer.ts`,
  `fafsa-app-provider.tsx`) rather than one, so the reducer — the part with
  actual logic worth testing — is a plain, pure function with zero React
  involved (`fafsaAppReducer(state, action)`), and so the context/component
  files don't mix component and non-component exports in one module
  (`eslint-plugin-react-refresh`'s `only-export-components` rule).
- **`useReducer`, not several `useState`s.** Every value change has to (a)
  immutably write the new value at its keypath, then (b) rerun the whole
  draft schema against _that_ new state and (c) store the resulting error
  map — three things derived from one new fact. A reducer expresses that as
  one pure `(state, action) => state` function; doing the same with
  separate `useState`s would mean either reading stale state for (b)/(c) or
  computing them inside a `setState` functional updater, which is exactly
  the side-effects-in-an-updater pattern React discourages (an updater can
  run twice under Strict Mode).
- **`FafsaApplication`/`FafsaAppProvider` accept an optional `initialData:
FafsaApplicationDraft` prop for seeding the form with existing data —
  validated with the _strict_ schema immediately, so every problem is
  surfaced on load, not just the ones present in the seeded data.**
  `FafsaApplicationDraft` — the same partial, lenient type `app` context
  state already is — not the strict `FafsaApplication` type, deliberately:
  the whole premise is that this data may be incomplete or fail
  validation (a saved-but-unfinished application, data from another
  system, etc.), and `FafsaApplication`'s type is only satisfiable by
  data that's _already_ fully valid, which would make "may not be valid"
  impossible to express at the type level. Implemented as `useReducer`'s
  third argument (the lazy-init function, `createInitialFafsaAppState` in
  `fafsa-app-reducer.ts`) rather than a `useEffect` that dispatches once
  on mount — the lazy-init form only ever runs once, before the first
  render, so there's no flash of empty fields before it fills in, and no
  separate action type needed just to seed state. That init function
  doesn't reimplement its own validation logic — it runs the seeded `app`
  straight through the exact same `VALIDATE_FOR_SUBMIT` action a real
  failed submit dispatches: the _strict_ schema (not `SET_VALUE`'s normal
  draft one), every erroring path added to `touched`, and
  `hasAttemptedSubmit` set `true`. That last part matters beyond just
  making errors visible immediately: without `hasAttemptedSubmit` already
  `true` from seed time, fixing just one seeded-invalid field would make
  `SET_VALUE` fall back to the draft schema and silently clear every
  other still-blank field's error — the exact bug `hasAttemptedSubmit`
  exists to prevent (see its own bullet below) resurfacing in a new form;
  reusing `VALIDATE_FOR_SUBMIT` wholesale sidesteps that by construction
  instead of needing a second, parallel fix. `ErrorSummary` renders
  immediately as a result (it's gated on `hasAttemptedSubmit`, now
  `true`), and — reversing an earlier version of this decision, corrected
  after real VoiceOver testing rather than assumption — focus _also_
  moves there on mount, via the same `focusErrorSummary()` a real failed
  submit uses. The original reasoning for leaving focus alone ("grabbing
  focus before the user has done anything would be a surprise, not a
  help") assumed `role="alert"` alone would still get the summary's
  content announced passively. It doesn't: a live region only announces
  content that _changes_ after the page has already loaded — content
  that's simply present at the very first render, however it got there,
  is never announced on its own, by VoiceOver or any other screen reader.
  That's not specific to this app or a browser quirk to route around;
  it's how live regions work everywhere, and it means `role="alert"` was
  never actually doing anything for data seeded via `initialData` — only
  for a genuinely later DOM mutation, which is exactly what a real failed
  submit already produces (`ErrorSummary` doesn't exist in the DOM at all
  until that moment) but an `initialData`-seeded render does not.
  Implemented as a `useEffect` in `FafsaApplicationForm` with an empty
  dependency array and an unconditional `focusErrorSummary()` call — no
  extra state needed to guard it. Two separate facts already do all the
  guarding: the empty dependency array is what keeps the effect to
  exactly once, ever, so it can't re-fire and duplicate the
  `focusErrorSummary()` call `handleSubmit` already makes itself on a
  _later_, real submit failure; and `focusErrorSummary()` is already a
  safe no-op when there's nothing to focus (no `initialData`, or
  fully-valid `initialData` that still sets `hasAttemptedSubmit` but
  leaves `ErrorSummary` rendering nothing with zero entries). First
  implementation read `hasAttemptedSubmit` and captured it in a `useRef`
  specifically to gate the call — entirely redundant once those two facts
  were actually reasoned through rather than assumed, and removed once
  spotted in review.
  Conditional sections (`ShowWhen`'s spouse/parent-income
  predicates) key off `app` state directly regardless of how it got
  there, so seeded data that implies a section should be visible (e.g.
  `maritalStatus: 'married'`) shows that section immediately, with no
  special-casing needed. Deliberately a one-time seed, not a controlled
  prop — changing `initialData` after first mount doesn't resync the
  form, consistent with every field already being an uncontrolled input
  (`defaultValue`, not `value`) elsewhere in this app; re-syncing a live
  prop into in-progress form state the user may have already started
  editing would fight them, the same reasoning that ruled out controlled
  inputs originally.
- **Every value change revalidates the entire draft schema, immediately —
  not just the field that changed.** This is what makes a cross-field rule
  react the instant its gating field changes: setting `maritalStatus:
'married'` immediately populates `errors['spouse.firstName']` etc., even
  before any spouse field has been touched, because the whole tree gets
  re-parsed on every `SET_VALUE`. At this form's size (~14 fields) that's
  cheap; it's an O(whole schema) cost per keystroke-on-blur that would be
  worth revisiting if the form grew much larger.
- **Error _display_ is gated by a separate `touched` set, decoupled from
  validation itself.** The context always holds the full, current error map
  for the whole form (from the revalidation above), but a field only shows
  its own error once it's been blurred at least once — otherwise a
  freshly-loaded empty form would open with every required field already
  flagged red. `touched`/`SET_VALUE` are dispatched together from one
  `commit(value)` call (in the `useField` hook, see below) but are separate
  actions in the reducer, so a future control whose "commit" trigger isn't
  blur (e.g. a radio's `onChange`) can still pair them the same way without
  the context API changing.
- **One shared `useField(keypath)` hook** (`src/hooks/use-field.ts`) is the
  single point of context wiring for every field type — it resolves the
  field's current value, its errors gated by touched, and a `commit(value)`
  function that dispatches `setValue` + `touch` together. It deliberately
  stops there and does **not** compute `id`/`aria-invalid`/
  `aria-describedby` — those are DOM conventions specific to how a given
  control renders (one `<input>` keyed by its own keypath vs., say, a
  future radio group with one input per option), so baking a single-input
  shape into the hook would make it awkward for anything that doesn't fit
  that shape. Each component derives its own `id`/`errorId` from `keypath`
  and its own `aria-invalid` from `displayedErrors.length > 0` — three
  one-line duplications, judged cheaper than a hook whose contract quietly
  assumes "exactly one input per field."
- **`useField` is the one place that breaks its own "stops at value/errors,
  leaves DOM-facing derivation to the component" rule above — deliberately,
  for `required`.** `required: isFieldRequired(keypath, ctx.app)` is
  computed inside the hook itself, not left for each component to derive,
  because unlike `id`/`aria-invalid`/`errorId` (each a one-line function of
  data the component already has locally), `isFieldRequired` needs the
  *whole* live `app` object — a conditionally-required field's answer
  depends on a sibling field's value, not just its own (see `Validation
  strategy` above). Pushing that into every component would mean each one
  reaching into context for `app` directly, duplicating the same
  `isFieldRequired(keypath, ctx.app)` call six times over instead of once.
  Every field component destructures `required` off `useField(keypath)`
  alongside `value`/`displayedErrors`/`commit` and uses it for two things:
  an `aria-required={required}` on the control, and a conditionally-rendered
  "Required" hint next to the label/legend (see `Accessibility approach`
  above). Because it reads live `app` state on every call, a conditionally-
  required field's `required` updates the instant its gating field changes,
  the same render `errors` already does — selecting "Married" flips
  `useField('spouse.firstName').required` to `true` immediately, with no
  separate effect or resubscription needed.
- **Inputs are uncontrolled (`defaultValue`, not `value`).** Combined with
  the context-wide revalidation above, using a controlled `value=` prop
  would mean every keystroke-triggered-by-a-different-field's-blur
  re-renders every mounted input with a `value` prop, which is safe for an
  uncontrolled input (its DOM value is untouched by a re-render) but would
  either fight the user's typing or require additional plumbing to avoid it
  on a controlled one. The cost is fields don't display the schema's
  `.transform()`-normalized value (e.g. a lowercase state code wouldn't
  visually re-case to uppercase) — cosmetic only, not a validity issue.

- **`RadioGroup`/`SelectInput` are generic over the option value type `V`,
  not over the keypath.** `TextInput`/`NumberInput`/`DateInput` each have a
  fixed prop shape because their `keypath` is narrowed to a precomputed
  union (`TextPath`, etc.) — but a radio group's or dropdown's valid
  `options` depend entirely on which field it's bound to (`'single' |
'married'` for `maritalStatus`, all 51 state codes for
  `stateOfResidence`), so there's no single fixed union to narrow
  `keypath` to ahead of time. `src/types/fafsa-path.ts` exports
  `FafsaPathOfType<V>` (every path whose value is assignable to `V`) for
  exactly this: `RadioGroupProps<V extends string>` types `keypath` as
  `FafsaPathOfType<V>` and `options` as `RadioOption<V>[]`, so `V` gets
  inferred from the `options` array at each call site and `keypath` is
  checked against it — `<RadioGroup keypath="maritalStatus"
options={[{value:'single',...},{value:'married',...}]}>` only compiles
  because that's exactly the value type at `maritalStatus`. (An earlier
  attempt made these generic over the keypath instead, deriving `options`
  from `PathValue<Draft, P>` — that failed to even compile as an
  _interface_ declaration, since TypeScript checks a generic interface's
  field types against their constraints immediately, before any concrete
  `P` exists, and `PathValue<Draft, P>` isn't provably a `string` for an
  arbitrary `P`. Generic-over-`V` sidesteps this because `V extends
string` is checkable right away.) One consequence worth naming: because
  `FafsaPathOfType<V>` requires a path's _entire_ value domain to be
  covered by `V`, an options list has to include every valid value for
  that field, not a subset — offering only 2 of the 51 states, for
  instance, is a compile error. For an enum-like or dropdown field that's
  a feature (it's the same exhaustiveness guarantee `FIELD_LABELS`/
  `ERROR_MESSAGES` already lean on elsewhere), not a limitation being
  worked around.
- **A radio group's "leave without choosing" case needs `commit(null)` on
  blur, not a bare "mark it touched."** This was a real bug caught during
  development, not a hypothetical: an earlier version added a standalone
  `touch()` to `useField` for exactly this case, and it compiled and
  looked reasonable, but a unit test proved it never actually surfaced the
  REQUIRED error. The reason: `errors` only gets recomputed when
  `SET_VALUE` runs (see the revalidation bullet above) — a bare "mark
  touched" that doesn't also change the stored value leaves the schema
  looking at the same `undefined` it would see for a field that was never
  touched at all, since `.optional()` can't distinguish "touched but
  blank" from "never touched" without an actual value to look at.
  `RadioGroup`'s blur handler now calls `commit(null)`, but only if
  nothing has been selected yet (`value === undefined`) — `null` is what
  makes the blank state visible to the schema (same trick `NumberInput`
  already used for the same underlying reason), and once a real selection
  exists, `onChange` has already committed it, so there's nothing left for
  blur to do. `useField` intentionally has no standalone `touch()`
  anymore, precisely so a future field type doesn't reach for the same
  broken shortcut.
- **`ShowWhen`** (`src/components/show-when.tsx`) implements the
  conditional-fields idea directly: `<ShowWhen when={somePredicate}>
...</ShowWhen>` reads the live `app` straight from context (via the same
  `useFafsaAppContext` guard `useField` uses) and renders its children only
  while the predicate holds, so wiring the spouse fieldset and the
  parent-income field to their visibility is a one-line wrap at each call
  site in `fafsa-application.tsx` rather than each field needing its own
  visibility logic. **Hiding a section does not clear its stored
  values** — a hidden field's data just stops being rendered; it's still
  sitting in context state, untouched. This is safe with respect to
  _validation_: the cross-section rules that gate those fields'
  required-ness already only look at spouse/parent-income data when their
  gating condition holds (see `crossSectionRules` in
  `fafsa-application.schema.ts`), so a stale `spouse.firstName` left over
  from a moment when `maritalStatus` was `'married'` produces no error
  once it's back to `'single'`.
- **The visibility predicates themselves check for leftover data, not just
  the gating field.** `shouldShowSpouseSection`/
  `shouldShowParentIncomeSection` (`src/components/
fafsa-application-visibility.ts`) return true when `maritalStatus ===
'married'`/`dependencyStatus === 'dependent'` _or_ when the
  corresponding section already has data in it — so switching marital
  status from married back to single, having already typed spouse info,
  leaves the spouse fieldset visible (and editable) instead of hiding it.
  The reasoning: validation not erroring on that stale data (previous
  bullet) is not the same as it being invisible — that data is still
  exactly what would be submitted if the user hit submit right now, and
  silently hiding it would leave them unaware of what they're about to
  send. Keeping the section visible surfaces that, and leaving it editable
  (rather than read-only) lets the user clear it themselves if it's no
  longer relevant, rather than the form doing it for them. A number field
  needs `typeof value === 'number'`, not a nullish check, for this same
  "has data" test — a touched-but-blank number field stores `null`, not
  `undefined` (see `setValue` above), so a nullish check alone wouldn't
  distinguish "cleared" from "never touched," and `0` needs to still count
  as real entered data rather than being coalesced away. Both predicates
  are exported, plain functions (not defined inline in JSX) specifically
  so they're unit-testable without rendering — `.test.ts`, no DOM — the
  same reasoning behind pulling `focusErrorSummary` into its own module.
- **Submit is one more context method (`validateForSubmit`), not a
  parallel validation path.** It runs the strict schema against the
  current `app` and returns the parse result directly, so the caller
  (`useSubmitFafsaApplication`) can branch on success without a second
  parse. On failure, it also dispatches `VALIDATE_FOR_SUBMIT` (a reducer
  action alongside `SET_VALUE`/`TOUCH`) — same idea as
  `SET_VALUE`/`TOUCH`, but running the _strict_ schema and touching
  _every_ path with an error, not just one keypath — so a field the user
  never reached still shows its message the moment a submit is attempted,
  not just fields that happened to already be touched.
- **`hasAttemptedSubmit` (reducer state) makes post-submit errors persist
  as the user keeps editing, instead of vanishing the instant any field
  changes.** A real bug, caught in manual testing, not a hypothetical:
  submitting a blank form correctly flagged every required field — but
  filling in just the first one made _every other_ field's error
  disappear too. The cause was `SET_VALUE` always re-validating with the
  _draft_ schema on every edit, unconditionally, even right after
  `VALIDATE_FOR_SUBMIT` had just populated `errors` from the _strict_
  schema. The draft schema treats a field that's still absent from `app`
  as "not yet touched" (correct for normal progressive validation, wrong
  immediately after a failed submit, where "still blank" means "still
  invalid," not "not yet reached"). `hasAttemptedSubmit` starts `false`
  and flips to `true` the first time `VALIDATE_FOR_SUBMIT` runs, and
  `SET_VALUE` checks it: before a submit attempt, keep using the draft
  schema exactly as before; after one, switch to the strict schema for
  every subsequent edit too, so a field that's still blank keeps failing
  validation (and therefore keeps displaying, since it's already touched
  from the `VALIDATE_FOR_SUBMIT` dispatch) instead of silently reading as
  "unvisited." It never resets back to `false` — once a submit has been
  attempted, the form stays in this stricter validation mode for the rest
  of the session, which matches how most production forms behave once a
  user has tried to submit.
- **That dispatch is wrapped in `flushSync`** (from `react-dom`), the one
  place in this codebase that reaches for it. Every other `dispatch` call
  can afford to let React batch and re-render on its own schedule, but
  `validateForSubmit`'s caller needs to immediately query the DOM
  afterward for the now-rendered `ErrorSummary` and focus it — which only
  works if the DOM has actually been updated (`ErrorSummary` mounted, its
  `data-error-summary` attribute present) by the time
  `validateForSubmit()` returns, not on React's own timing. This is
  React's own documented use case for `flushSync` ("immediately read
  something from the DOM, like scroll into view or focus an element"
  after a state update) — not a workaround, the textbook scenario. (This
  used to matter for a different DOM target — the first `data-invalid`
  field — before focus moved to the summary instead; see the
  `ErrorSummary` bullets further down. The underlying reason `flushSync`
  is needed at all hasn't changed, only what gets queried afterward.)
- **`data-invalid` no longer exists** — it was the query-hook attribute
  `focusFirstInvalidField()` used to find "whichever field is first, in
  DOM order, that's currently invalid." Once focus started going to
  `ErrorSummary` on submit failure instead of a specific field (see the
  `ErrorSummary` bullets below), that utility and the attribute it
  queried for had no remaining purpose and were deleted outright rather
  than left as unused dead code — every field component's `aria-invalid`
  (kept, still needed for assistive tech) already communicated the same
  "is this field currently invalid" fact on its own.
- **The `<form>` has no `onSubmit` at all, and `SubmitButton` is
  `type="button"`, not `type="submit"` — the form has no submit-type
  control anywhere, so pressing Enter in a field can never submit it.**
  This replaced an earlier `<form onSubmit>` + `noValidate` design, kept
  here for context since it explains a real bug that's now structurally
  impossible rather than just avoided: with two fields invalid at once —
  a too-young date of birth and a negative student income — submitting
  used to focus student income instead of date of birth, even though date
  of birth comes first in the form. Cause: `NumberInput` sets a native
  `min` attribute (a UX hint only — see `field-props.ts`), and _having_
  one on any field turns on the browser's own native constraint
  validation for the whole form; a native-invalid submit attempt blocks
  the `submit` event entirely before React's `onSubmit` ever runs, and
  the browser focuses whatever _it_ considers the first invalid field by
  its own native rules — date of birth has no native attribute that can
  express "student must be at least 14" (a business rule, not an HTML
  constraint), so it looked natively valid and got skipped. `noValidate`
  fixed that by disabling native interception. Once submission moved to a
  plain button click instead (specifically so Enter-to-submit could be
  disabled — a later, separate requirement), there was no longer any
  native submission event for the browser to intercept in the first
  place, so the whole native-constraint-validation class of bug — and
  `noValidate`'s reason for existing — went away on its own.
  `fafsa-application.test.tsx` still has a test confirming both kinds of
  field (with and without a native HTML constraint) correctly show up in
  the error summary, though it's no longer guarding against the specific
  hijacking bug, since that's no longer reachable by construction.
- **`useSubmitFafsaApplication`** (`src/hooks/use-submit-fafsa-application.ts`)
  owns submit _logic_, not DOM/focus: its `attemptSubmit()` (no
  arguments — see above) calls `validateForSubmit()` and returns `false`
  on failure — no simulated request is made (the assignment's "prevent
  submission if there are validation errors" is enforced by simply never
  reaching that code) — or, on success, logs the validated,
  schema-transformed payload (trimmed strings, uppercased state code —
  the actual parsed data, not the raw draft state, "so it can be
  verified"), waits one second (`await new
Promise(resolve => setTimeout(resolve, 1000))`, standing in for a real
  API call), reports success, and returns `true`. Status
  (`idle`/`submitting`/`success`) is local `useState` in the hook, not
  context — nothing outside the submit button itself needs to know
  whether a submission is in flight. `attemptSubmit` deliberately doesn't
  touch the DOM at all (see the next bullet) — it returns a plain boolean
  and lets the caller decide what "failure" should look like.
- **Focus management on a failed submit belongs to `fafsa-application.tsx`,
  not the hook.** `FafsaApplicationForm`'s own `handleSubmit` wraps
  `attemptSubmit`: `await`s it, and if it returned `false`, calls
  `focusErrorSummary()` (`src/utils/focus-error-summary.ts` — a tiny,
  framework-free `document.querySelector('[data-error-summary]')
?.focus()`; see the `ErrorSummary` bullets below for why it targets the
  summary rather than a specific field). The reasoning: "where should
  focus land when validation fails" is a property of _this specific
  form's rendered layout_ — a concern of the component that actually
  renders the DOM — not of a hook whose job is deciding success/failure
  and running the (simulated) API call. A different form built on the
  same hook might reasonably want different failure UX (an error banner
  instead of a focus jump, say) without needing to touch
  `useSubmitFafsaApplication` at all. Splitting the DOM logic into its
  own tiny utility (rather than inlining the `querySelector` call in the
  component) also makes its "nothing matched" branch trivially
  unit-testable in isolation (`focus-error-summary.test.ts`) — that
  branch can't actually be triggered through the real form (a failed
  `validateForSubmit` always means `ErrorSummary` renders), so it needs a
  fixture built by hand rather than a full-form scenario. One genuine
  subtlety this
  split surfaced: `handleSubmit` is `async` and `await`s `attemptSubmit`
  before deciding whether to focus — `await` always defers its
  continuation to a microtask _even when the awaited value is already
  resolved_, so the focus-jump runs strictly after the triggering click
  event has finished, not synchronously within it. Tests that assert on
  `document.activeElement` after a simulated click have to account for
  that (wrap the click in `await act(async () => { ... })`, not just fire
  it and assert immediately) — see `fafsa-application.test.tsx`.
- **`SubmitButton` is purely presentational** — it receives `status` and
  `onClick` as props and renders a `<button type="button">` (disabled
  while submitting) wired to that `onClick`, plus a success message, both
  driven by `status`; it has no `useFafsaAppContext` call of its own.
  `type="button"`, not `type="submit"`, and an explicit `onClick` rather
  than relying on a `<form onSubmit>` — deliberately so this is the
  _only_ way to trigger a submission; with no submit-type control
  anywhere in the form, pressing Enter in any field can't submit it (see
  the `noValidate`/native-constraint-validation bullet above for the
  history of why the form used to rely on `onSubmit` at all, and the bug
  that shape had). The success message region is
  `role="status"`/`aria-live="polite"` and, like `ShowWhen`'s announcement
  region, always rendered (never conditionally mounted) so the live
  region exists in the DOM before its text changes — the same
  reliability concern as `ShowWhen`, except this message is meant to be
  _seen_ too, not just heard, so unlike `ShowWhen`'s it isn't visually
  hidden.

- **`CurrencyInput` is `type="text"` + `inputMode="decimal"`, not
  `type="number"`, so it can actually display formatted currency
  ("$5,000.00") — the assignment explicitly requires Student/Parent Income
  be "formatted as currency," and a native number input strips any
  non-numeric character, including "$" and thousands separators, so there's
  no way to show that formatting while staying `type="number"`. The
  displayed value swaps representation on focus/blur rather than being
  permanently formatted: on focus, the raw number (`5000`) replaces the
  formatted string so the user edits plain digits, not a string with
  embedded punctuation; on blur, `commit()` stores the parsed number
  (schema-facing, exactly like `NumberInput`) and the field's own DOM value
  is reformatted via `Intl.NumberFormat('en-US', { style: 'currency',
currency: 'USD' }).format(...)` — same uncontrolled-input, direct-
  `.value`-mutation pattern as every other field type (see the bullet
  above), not a switch to a controlled input. Typed/pasted `$`/`,`
  characters are stripped before parsing, and unparseable input (e.g. a
  pasted non-numeric string) is treated the same as blank rather than as
  `NaN`. USD's default fraction digits are already 2 (`$5,000.00`, not
  `$5,000`/`$5,000.5`), confirmed empirically before relying on it, so no
  explicit `minimumFractionDigits`/`maximumFractionDigits` is needed. One
  consequence: `CurrencyInput` has no native `min` attribute (there's
  nothing sensible to hint at without a numeric stepper), so it no longer
  participates in the native constraint validation the `noValidate` bullet
  above describes — `household.numberInHousehold`/`numberInCollege` (still
  `NumberInput`) are the only fields left exercising that path, which is
  why their regression test now uses those fields instead of student
  income.
- **An invalid character (e.g. a letter) is left alone while the user is
  typing, and only rejected on blur — deliberately, not as an oversight.**
  Because `type="text"` (see above) has none of a native number input's
  own rejection of non-numeric characters, a value like `"500a"` can be
  typed at all; on blur, parsing it fails and the field is cleared (not
  just the underlying committed value, which was the original bug here —
  see the next bullet) so the display matches the REQUIRED error that
  appears alongside it, the same as any other blank required field.
  Blur, not change, is the deliberate choice: clearing mid-keystroke would
  fight whatever the user is in the middle of typing (e.g. pasting a
  formatted amount that briefly contains a stray character before the
  rest of the paste lands), whereas blur is already the point where every
  other field in this app commits and validates.
- **The bug that fix replaced: the NaN branch used to commit `null`
  without clearing the field's own displayed value.** A value that failed
  to parse on blur (e.g. `"500a"`) correctly flipped the underlying
  committed value to `null` (surfacing REQUIRED), but the DOM's own
  `value` was left untouched — so the field visibly still showed `"500a"`
  even though its description now said "required," a mismatch between
  what's displayed and what the app considers true. The fix is one extra
  line in that branch (`event.target.value = ''`), so the field's display
  and its validation state agree once it's actually been blurred.
- **`ErrorSummary` now receives focus itself on a failed submit — the
  common WCAG/GOV.UG "focus the summary" pattern, not the app's original
  design.** This reverses an earlier, deliberate decision (see the
  original reasoning preserved below) to instead focus the first invalid
  field directly in DOM order. That original choice was reconsidered
  after a run of real-VoiceOver-testing rounds (see `Accessibility
approach`) spent getting individual per-field `aria-live`/
  `aria-describedby` announcements to behave correctly across
  focus/blur/submit — landing on a single field at a time meant every one
  of those had to be independently bulletproof against real
  WebKit/VoiceOver quirks. Focusing one already-`role="alert"` container
  that reliably announces itself, lists every problem up front, and lets
  the user choose where to go next via `focusField` is a sturdier,
  better-precedented answer to the same problem (this is literally how
  GOV.UK's Design System does it), even though it costs a keyboard/screen
  reader user one extra step (summary → entry → field) versus landing
  directly in the first broken field. `focusErrorSummary()`
  (`src/utils/focus-error-summary.ts` — a tiny, framework-free
  `document.querySelector('[data-error-summary]')?.focus()`, same shape
  as the `focusFirstInvalidField()` it replaced) is what
  `fafsa-application.tsx`'s `handleSubmit` calls on failure now.
  `ErrorSummary`'s outer `<div>` gained `tabIndex={-1}` (programmatically
  focusable, not a regular Tab stop) and `data-error-summary` (the query
  hook, same convention as `data-field`). `role="alert"` was left in
  place rather than removed even though the container is now always
  explicitly focused too — there's a real, known risk of the two
  mechanisms (a role="alert" region's own mount-time announcement, and a
  screen reader's read-out of whatever just received focus) doubling up
  in some AT/browser combinations, which is worth specifically checking
  for the next time this is verified with VoiceOver, but wasn't
  confirmed as an actual problem in this app before locking in the
  simpler, more conservative diff (keep what already worked, add the
  focus move on top) over speculatively removing something without
  evidence it needed to go.
- **Original reasoning for the design this replaced, preserved for
  context on why it wasn't simply an oversight:** the common WCAG/GOV.UK
  pattern moves
  focus to the summary itself so a screen reader user hears "N problems"
  before landing on any specific field. This app's first design
  instead kept `ErrorSummary` a secondary, non-focus-stealing artifact —
  rendering once `hasAttemptedSubmit` is true and at least one touched
  field still has an error, announced via `role="alert"`, listing every
  problem as an individually clickable entry, but never taking focus
  itself — because direct-to-first-invalid-field had already been
  confirmed as this project's own expected behavior via an earlier bug
  fix (the `noValidate` bullet above), not chosen as an abstract
  convention. That reasoning wasn't wrong on its own terms; it was
  superseded by what real accessibility testing surfaced once the app
  had enough per-field ARIA complexity for the summary-first pattern's
  robustness advantage to actually matter.
- **Visibility is gated on `hasAttemptedSubmit`**, exposed through context
  specifically for this. Before a submit is attempted, per-field errors on
  blur are feedback enough — a summary appearing the moment a single field
  is blurred blank, before any submit attempt, would be premature. Because
  `hasAttemptedSubmit` never resets back to `false` (see the bullet on it
  above), the summary also correctly disappears again if the user fixes
  every remaining error by editing fields directly, without re-submitting —
  its entries are recomputed from the live `errors`/`touched` context state
  on every render, not snapshotted at the moment of the failed submit.
- **Each entry is a `keypath` plus that field's own already-composed
  message(s), not a separate "`{field name}`: `{message}`" string.** Every
  `ERROR_MESSAGES` builder already embeds the friendly field name (see
  `field-types.ts`/`error-messages.ts`), so an entry's message text is
  already self-describing without a redundant prefix.
- **The heading's own text ("There are N problems with your
  submission") lives in `src/schemas/shared/error-summary-messages.ts`
  (`errorSummaryHeading(count)`), not inline in `error-summary.tsx`** —
  consistent with every other piece of this app's user-facing copy
  (`ERROR_MESSAGES`, `FIELD_LABELS`) being kept in `schemas/shared/` rather
  than scattered across the components that render it, for the same
  reason: a copy change or a future localization pass has one place to
  look, not a grep across every component.
- **`focusField(keypath)` (`src/utils/focus-field.ts`) jumps to one
  _specific_, named field regardless of its current validity**, via a
  `data-field={keypath}` attribute every field component sets
  unconditionally, not just while invalid. `RadioGroup` sets it only on
  its first option — a jump-target for a radio group naturally lands
  there, since selecting any option resolves the group as a whole. Each
  `ErrorSummary` entry's `onClick` calls `focusField(entry.keypath)`, and
  is a `type="button"` (not the default `type="submit"`) since it lives
  inside the `<form>` and would otherwise trigger a submit on click. (This
  used to sit alongside a parallel `focusFirstInvalidField`/`data-invalid`
  mechanism for "find whichever field is first, in DOM order, that's
  currently invalid" — since removed now that submit failure focuses
  `ErrorSummary` instead of a specific field; see the bullets above.)
- **Entries are listed in schema/error-object order, not DOM/visual
  order** — a deliberate simplification, not an oversight. The two orders
  genuinely differ (e.g. `stateOfResidence` is declared last in the schema
  but rendered second in the form; `dependencyStatus` is declared early but
  rendered in the last fieldset), and matching visual order exactly would
  mean either a second, hand-maintained field-order list kept in sync with
  the form's actual layout, or querying the DOM for `[data-field]`
  positions during render — a read-the-DOM-during-render pattern this
  codebase otherwise avoids. Unlike the focus-jump bug this deliberately
  doesn't reintroduce, a summary listing entries in a slightly different
  order than the visual layout is a minor readability quirk, not a
  functional one: every entry is independently clickable and jumps to the
  correct field regardless of the list's own order.

See `Validation strategy` above for the closely related note on why a
blurred-but-blank field must commit `''`/`null` rather than `undefined`,
and on the `.prefault({})` fix that makes an entirely-untouched section
produce per-field errors instead of one opaque section-level one — without
it, an entirely-untouched Student Info section would have no `data-invalid`
anywhere in it for the focus-jump above to find.

## Testing strategy

- Test stack established: Jest + ts-jest + jsdom + React Testing Library, with CSS
  imports mocked via `identity-obj-proxy` and static asset imports mocked via a stub
  module (`src/test/fileMock.ts`), configured in `jest.config.cjs`.
- A minimal smoke test (`src/App.test.tsx`) verifies the test pipeline renders a
  component and queries it by accessible role — this pattern (query by role/label,
  not by test ID or CSS selector) will be the default approach for form field tests
  going forward, since it doubles as a check that the markup is accessible.
- **A `if (result.success) return;` (or `if (!result.success) { ... }`)
  immediately after an `expect(result.success).toBe(...)` on a Zod
  `safeParse()` result is a TypeScript-narrowing guard, not a second,
  redundant runtime check.** `safeParse()` returns a discriminated union
  (`{ success: true; data } | { success: false; error }`), and a Jest
  assertion doesn't narrow a TypeScript union the way an `if` does — only
  control flow does. Without the guard, accessing `result.error` afterward
  wouldn't type-check. The `expect(...)` line above it is what actually
  fails the test at runtime if the assumption is wrong; by the time the
  guard is reached, that's already been proven true, so its `return` (or
  the body it wraps) is effectively dead code that exists only to satisfy
  the compiler — worth calling out since, read on its own, it can look
  like a stray early-exit that silently skips the rest of a test rather
  than what it actually is. Used as a guard clause (`if (result.success)
return;`, unindenting the rest of the test) in the two tests with a long
  run of assertions afterward, and as a wrapping `if (!result.success) {
... }` in shorter ones — see the comment at the first occurrence in
  `fafsa-application.schema.test.ts` for the fuller explanation.
- `pnpm test` collects code coverage by default (`jest --coverage`, configured in
  `jest.config.cjs`); `pnpm test:watch` skips it to keep local iteration fast.
  Coverage is scoped to `src/**/*.{ts,tsx}`, excluding the app entrypoint
  (`main.tsx`), test setup/helpers, and type declaration files, since those aren't
  meaningful to measure. Reports are written to `coverage/` (text summary in the
  terminal, plus HTML/lcov, gitignored). No coverage thresholds are enforced yet —
  intentionally deferred until there's real validation logic to measure against,
  rather than picking an arbitrary number against the current placeholder component.
- **`Path`/`PathValue` (compile-time-only types) are tested via
  type-equality assertions, not `expect()`.** `src/types/path.test.ts`
  declares a hand-rolled `Equal<A, B>`/`Expect<T extends true>` pair and a
  handful of exported type aliases that only compile if the equality holds
  (e.g. `PathValue<FafsaApplicationDraft, 'household.numberInHousehold'>`
  really is `number | undefined`) — `ts-jest` type-checks every file it
  transforms, so a broken `Path`/`PathValue` change fails this file the
  moment it stops compiling. One trivial `it()` block exists only to
  satisfy Jest's "a test file must contain at least one test" requirement.
- **The reducer is tested as a plain function, no rendering involved**
  (`src/components/fafsa-app-reducer.test.ts`) — immutable updates at a
  nested path, sibling sections keeping their object identity across an
  unrelated update, a cross-field rule (`spouse.*` required) firing off a
  single `SET_VALUE` with no `TOUCH` involved, and `TOUCH` being a true
  no-op (same state reference back) on a repeat dispatch for an
  already-touched path.
- **`useField` is tested via `renderHook`** (`src/hooks/use-field.test.tsx`)
  against a real `FafsaAppProvider`: errors existing on a path before it's
  touched but not being exposed through `displayedErrors`, `commit`
  marking touched and populating/clearing errors, and throwing outside a
  provider.
- **Each input component is tested through the accessibility tree**
  (`text-input.test.tsx`, `number-input.test.tsx`, `date-input.test.tsx`),
  queried by role/label per the pattern above: no visible error before
  interaction, error + `aria-invalid` appearing together in the same blur,
  clearing on a valid value, the error node not being a second
  labelling element, and (for `TextInput`) that an uncontrolled field's
  typed-in value survives an unrelated field's blur — the concrete
  regression test for the uncontrolled-input choice now that every blur
  re-renders every mounted field (see `State management`).
- **`RadioGroup`/`SelectInput`/`ShowWhen` are tested the same
  accessibility-tree-first way**, plus what's specific to each: `RadioGroup`
  — options rendered as `role="radio"` with a `role="radiogroup"` accessible
  name from the legend, mutual exclusivity across a click on each option,
  and (the regression test for the bug described in `State management`)
  that tabbing through the group without selecting anything still
  surfaces the REQUIRED error on blur. `SelectInput` — the placeholder
  renders as a disabled option, blurring on the placeholder surfaces
  REQUIRED, selecting a real option and blurring clears it.
  `ShowWhen` — children absent when the predicate is false, present when
  true, and (via a small harness component sharing one real
  `FafsaAppProvider`, not two disconnected ones) that committing a value
  through the actual `useField`/`commit` path makes a hidden section
  appear without remounting the whole tree; plus the `role="status"` live
  region's own behavior — present with `aria-live="polite"` and no text
  before any toggle, and its text reads `"{label} shown"`/`"{label}
hidden"` after the gating field actually changes in each direction.
- **The "Required" hint/`isFieldRequired` resolver has its own dedicated
  test file** (`src/schemas/resolve-field-schema.test.ts`): every
  unconditionally-required field resolves `required: true` and every
  conditionally-required one resolves `false` on its own schema node;
  `isFieldRequired` is tested against representative `FafsaApplicationDraft`
  fixtures for both the not-yet-gated and gated cases (`spouse.*` under
  `single`/absent vs. `married`, `income.parentIncome` under
  `independent`/absent vs. `dependent`). `use-field.test.tsx` adds the same
  coverage one layer up, through `useField` and a real `FafsaAppProvider`,
  confirming `required` flips from `false` to `true` on the same
  `commit('married')` that already flips `spouse.firstName`'s errors — one
  shared fixture proving both derive from the same live context state.
  `text-input.test.tsx` adds one accessibility-tree-level test each for the
  static and the conditional case: `aria-required` reflecting the resolved
  value, the visible "Required" hint present/absent alongside it, and both
  flipping together once the gating field is set. `radio-group.test.tsx`
  adds the `RadioGroup`-specific regression coverage from the fix described
  in `Accessibility approach` above — `aria-required` lands on the group
  (`role="radiogroup"`) rather than an individual `role="radio"` option,
  and the hint is a child of `<legend>`, not a sibling positioned in front
  of the options.
- **The submit flow is tested at four levels**, matching how the logic
  itself is layered: `fafsa-app-reducer.test.ts` covers
  `VALIDATE_FOR_SUBMIT` and `hasAttemptedSubmit` as plain functions (every
  required field errors individually on a fully-empty app — the concrete
  regression test for the `.prefault({})` fix in `Validation strategy` —
  already-touched paths survive alongside newly-touched ones, a fully
  valid app produces no errors, and — the regression test for the
  `hasAttemptedSubmit` bug in `State management` — `SET_VALUE` after a
  failed `VALIDATE_FOR_SUBMIT` keeps every other still-blank field's error
  instead of silently reverting to draft-schema behavior).
  `fafsa-app-provider.test.tsx` covers `validateForSubmit` itself via
  `renderHook`: a failing call returns `{ success: false }` and leaves
  every erroring field's `displayedErrors` populated (proving the
  `flushSync`'d dispatch actually lands), a passing call returns the
  schema-_transformed_ data (uppercased state code), not the raw draft.
  `use-submit-fafsa-application.test.tsx` covers `attemptSubmit` itself
  against a real (if minimal) DOM — only `studentInfo.firstName`/
  `studentInfo.lastName` are actually rendered; every other required field
  is filled by calling `useField(...).commit(...)` directly, since
  `validateForSubmit` always runs the complete real schema regardless of
  which fields happen to be mounted — using fake timers for the 1-second
  delay and a `console.log` spy: an invalid submission performs no
  simulated request at all and leaves `status` at `'idle'`; a valid one
  disables the button, logs the transformed payload, and — after
  advancing the fake timer — re-enables the button and shows the success
  message. Notably, this file does _not_ assert on focus at all — that's
  no longer this hook's concern. `fafsa-application.test.tsx` covers what
  moved to the component: submitting the real, full form empty moves
  focus to `ErrorSummary`, and clicking one of its entries jumps to and
  correctly describes that specific field; a second test fills out every
  one of the ~14 real fields and submits, confirming nothing gets
  refocused and the success path completes end to end — this is also the
  one test in the suite that exercises the whole rendered form as a real
  user would, not through a minimal harness; a third test fills the whole
  form validly except for a date of birth that's too young (no native
  HTML constraint can express that) _and_ a household count below the
  native `min` on `NumberInput`, and confirms both show up correctly in
  the summary — see the `noValidate`/`SubmitButton` bullets above for why
  this no longer guards against an actual hijacking bug, just confirms
  the "native constraint or not" distinction doesn't affect what surfaces.
  `focus-error-summary.test.ts` covers the extracted DOM utility directly:
  focuses the `[data-error-summary]` element when present, and is a no-op
  when it isn't — the "summary not rendered" branch that isn't reachable
  through the real form at all (a failed `validateForSubmit` always means
  `ErrorSummary` renders), so it's tested against a hand-built fixture
  instead.
- **`shouldShowSpouseSection`/`shouldShowParentIncomeSection` are unit
  tested directly** (`fafsa-application-visibility.test.ts`, plain
  functions against a `FafsaApplicationDraft` object, no rendering) —
  false on a completely empty app, true while married/dependent even with
  no section data yet, false once single/independent with no leftover
  section data, and (the concrete regression coverage for the "don't hide
  data the user would still be submitting" behavior) true once
  single/independent again if any field in that section still has data —
  one `it.each` across `firstName`/`lastName`/`ssn` for the spouse case,
  plus a `parentIncome: 0` case proving a real `0` still counts as data
  rather than being treated as blank, and a `parentIncome: null` case
  proving a touched-then-cleared field (which `NumberInput` stores as
  `null`, not `undefined`) is correctly treated as _not_ having data.
  `fafsa-application.test.tsx` adds the integration-level proof that the
  real, rendered form is actually wired to these functions: type into the
  spouse/parent-income field, switch back to single/independent, confirm
  the field is still rendered with its value intact.
- **`CurrencyInput` is tested the same accessibility-tree-first way**
  (`currency-input.test.tsx`): renders with no visible error initially;
  blurring empty commits `null` and surfaces REQUIRED; a valid value is
  reformatted as currency on blur and clears the error; a negative value
  still surfaces `NEGATIVE_INCOME` while remaining formatted (e.g.
  `-$1,000.00`); typed `$`/`,` characters are stripped before parsing;
  focusing a formatted value shows the raw unformatted number, which
  reformats again on blur; a typed letter is still displayed while the
  field is focused; blurring with a letter still in the field clears it
  and shows REQUIRED (the regression test for the bug described in
  `State management`); and other unparseable input without letters
  (multiple decimal points) is cleared and shows REQUIRED the same way on
  blur. `fafsa-application.test.tsx`'s existing income-field
  assertions were updated for the role change (`spinbutton` → `textbox`)
  and to assert on the formatted string (`'$65,000.00'`) instead of a raw
  number, and its `noValidate` regression test was re-targeted at
  `household.numberInHousehold`/`numberInCollege` now that student income
  no longer has a native `min` to violate (see the `CurrencyInput` bullet
  in `State management`).
- **`ErrorSummary` is tested with the same harness pattern as
  `useSubmitFafsaApplication`** (`error-summary.test.tsx`): only
  `studentInfo.firstName`/`studentInfo.lastName` are actually rendered,
  every other required field is filled by calling `useField(...).commit(...)`
  directly, and a button calls `validateForSubmit()` directly rather than
  going through the full submit hook, since only `hasAttemptedSubmit`/
  `errors`/`touched` matter for this component. Covers: no summary before
  any submit attempt, even with a touched/blurred invalid field; no summary
  after a submit attempt if the whole app is valid; singular vs. plural
  heading wording; each entry's click handler moving focus to its
  corresponding field; and — the regression coverage for the
  `hasAttemptedSubmit`-never-resets behavior — the summary disappearing
  again once every error is fixed by hand, without ever re-clicking submit.
  `fafsa-application.test.tsx`'s existing empty-submit test additionally
  asserts the summary appears alongside the focus-jump and that clicking a
  non-first entry (last name) moves focus there, and its valid-submission
  test asserts no summary renders when there's nothing wrong.
- **`focusField` is tested directly** (`focus-field.test.ts`), mirroring
  `focus-error-summary.test.ts`: focuses the element whose `data-field`
  matches a given keypath, and is a no-op when nothing matches.
- **`errorSummaryHeading` is tested directly** (`error-summary-messages.test.ts`),
  the same way `fieldLabel`/`ERROR_MESSAGES` are: singular wording for
  exactly one problem, plural wording for more than one.
- **`personName` is tested the same way as `ssn`** (`primitives.test.ts`):
  allows blank (required-ness is a separate concern), trims a provided
  value, accepts a name with an accented letter/hyphen/apostrophe
  (`"José"`, `"Mary-Jane"`, `"O'Brien"`), and rejects a name containing a
  digit or another symbol with `INVALID_NAME_FORMAT` — the regression
  coverage for the bug described in `Validation strategy`.
  `student-info.schema.test.ts`/`spouse.schema.test.ts` each add one
  section-level test confirming the same rejection surfaces through the
  full section schema, not just the unwrapped primitive.
- Further test-strategy decisions (whether automated accessibility checks
  like `axe-core` are integrated) are TBD.

## Time spent (estimate)

1hr 30min - Schema definition and validation logic
1hr 15min - Typed keypaths, form context/reducer/hook, text/number/date inputs
1hr 15min - Radio group, select dropdown, and conditional-field visibility
15min - Safari keyboard-nav caveat write-up; ShowWhen live-region announcement
30min - Submit button: strict-schema validation, focus-first-invalid-field, simulated API call, and the .prefault({}) schema fix it uncovered
15min - Bug fix: errors vanishing on edit after a failed submit (hasAttemptedSubmit)
15min - Moved focus management from useSubmitFafsaApplication into fafsa-application.tsx
15min - Kept hidden sections visible when they still hold data the user would be submitting
15min - Bug fix: native min-attribute constraint validation hijacking submit/focus (noValidate)
30min - Currency formatting for Student/Parent Income (CurrencyInput, focus/blur value swap) and error summary, bug fixes
5min - Bug fix: currency letter handling reworked to clear on blur, not on change
5min - Bug fix: no visible focus ring on a radio group reached via the error summary (:focus-visible heuristic)
15min - Bug fix: per-field blur errors not announced by VoiceOver (aria-live="polite" on error spans)
15min - Bug fix: that aria-live change spammed errors while navigating with VoiceOver; gated it behind actual field interaction, not just blur
15min - Refactor: moved the local per-component hasInteracted state into context/reducer as a second set (interacted) parallel to touched
15min - Bug fix: VoiceOver read an untouched field's error via ordinary arrow-key navigation, not just via aria-live; hid the error span from the accessibility tree until interacted (aria-hidden)
15min - Bug fix: aria-hidden alone didn't stop VoiceOver announcing the error on blur (WebKit announces aria-describedby text changes independent of the referenced node's hidden state); made aria-describedby itself conditional, added announceErrors to also cover the post-submit case
15min - Design change: focus the error summary on a failed submit (GOV.UK pattern) instead of the first invalid field; removed the now-unused focusFirstInvalidField/data-invalid mechanism entirely
5min - Cleanup: removed touched/hasInteracted from UseFieldResult, no longer read by any component
15min - Design change (final): reconsidered whether per-field blur announcements were ever really "spam" rather than correct info; simplified aria-live/aria-describedby to unconditional static attributes, confirmed via VoiceOver testing (including a Read-All-only double-read, accepted as a minor cost), removed interact/hasInteracted/announceErrors/the interacted context state entirely
5min - Bug fix: SubmitButton changed to type="button" + onClick so Enter in a field no longer submits the form; fixed the resulting build breakage (onClick now required), dropped the now-pointless event param from attemptSubmit/handleSubmit, removed the moot noValidate/form onSubmit, rewrote the regression test whose premise (native validation hijacking) is no longer reachable
5min - Documentation: Accessibility testing (Lighthouse 100/100) recorded a Chrome-only VoiceOver bug found testing DateInput (native date-input value announced as a nonsensical percentage) as a known, unfixed platform limitation, not an app bug
5min - Feature: added an optional initialData prop (FafsaApplication/FafsaAppProvider) for seeding the form with existing, possibly partial/invalid data, via useReducer's lazy-init so errors are pre-computed but nothing is pre-touched, runs validation
15min - Bug fix: VoiceOver never announced ErrorSummary when initialData loaded with errors, since role="alert" only announces post-load mutations, not content already present at first render; moved focus there on mount (reversing the earlier no-auto-focus decision) via a useEffect with an empty dependency array
5min - Cleanup: removed an unnecessary useRef guarding that mount effect — the empty dependency array and focusErrorSummary()'s own no-op-when-nothing-to-focus behavior already covered everything it was checking for
5min - Verified the 320px+ mobile requirement: rendered the app in a 320px-wide iframe (the browser window itself wouldn't shrink below its OS-enforced minimum), confirmed no horizontal overflow on the base form, the nested Spouse Information fieldset, and a failed-submit error summary with wrapping multi-line text; documented the fluid, breakpoint-free layout reasoning in Styling approach
5min - Bug fix (user-reported): error summary entries wrapping at 320px centered each line instead of aligning left, since browsers default <button> to text-align: center and the entry buttons had never explicitly reset it; added text-align: left to .link
5min - Bug fix (user-reported): a per-field error long enough to wrap at 320px (e.g. SSN format error) rendered on top of the next field's label instead of just crowding it, since the error span was absolutely positioned inside a margin sized for exactly one line; moved it into normal document flow so wrapped text grows the field's real height instead of overflowing a fixed one
5min - Cleanup: trimmed multi-paragraph code comments across ~20 files down to 1-4 lines each (~240 net lines removed), keeping the non-obvious why and dropping restated context/repeated reasoning; DECISIONS.md itself left untouched, since it's a graded deliverable, not context overhead
40min - Feature: "Required" field hint. Added resolveFieldSchema/isFieldRequired (schema-introspecting resolver, safeParse(null) probe), refactored crossSectionRules into a declarative CONDITIONAL_REQUIREMENTS table so the hint and validation share one source of truth, wired a required field through useField into all six input components (aria-required plus a visible, aria-hidden hint), and verified in-browser (static and conditional cases) alongside new unit/component tests
5min - Bug fix (user-reported): RadioGroup's aria-required had no valid target (role="radio" doesn't support it) and its "Required" hint rendered in front of the options instead of next to the legend; moved aria-required to an explicit role="radiogroup" on the fieldset and nested the hint inside <legend> (safe now that it's aria-hidden), updated the affected test's role query, reverified in-browser
