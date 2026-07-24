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
and the error summary. Actual screen reader (VoiceOver/NVDA) and automated
(axe-core/Lighthouse) testing are still deferred to a follow-up pass.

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
- **`focusField()`/`focusFirstInvalidField()` landing on a radio group's
  first option genuinely moves focus there (`document.activeElement` is
  correct), but Chrome showed no visible ring at all — a real bug, found
  by checking in an actual browser, not just jsdom.** Confirmed the root
  cause empirically: `document.activeElement.matches(':focus-visible')`
  evaluated to `false` for the radio in this exact scenario (focus moved
  programmatically, as a side effect of clicking a _different_ element —
  an `ErrorSummary` entry), while the identical situation for a text
  input (`focusFirstInvalidField()` landing on `studentInfo.firstName`
  after a failed submit) had `:focus-visible` evaluate `true` and showed
  its usual ring. Chrome's `:focus-visible` heuristic is apparently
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
- **A field's total height stays constant whether or not its error is
  shown, so an error appearing on one field never shifts every field below
  it.** Each field is now wrapped in a `position: relative` container
  (`.field` in `field-input.module.scss`) with a fixed `margin-bottom`
  sized to fit one line of error text; the error `<span>` is
  `position: absolute`, anchored to the bottom of the input, so it renders
  inside that already-reserved margin instead of adding new height when it
  appears. In effect the error fills the gap that was always going to sit
  between this field and the next one's label, rather than pushing that
  label further down. This is as much a correctness concern as a polish
  one — content that shifts position out from under a pointer or a
  keyboard user's focus mid-interaction is a recognized usability/
  accessibility failure mode (WCAG's unexpected-context-change concern),
  and it's particularly disruptive for low-vision users zoomed in, who
  have less surrounding context to reorient with after a jump. Tradeoff:
  a message long enough to wrap past one line will visually overlap the
  next field's label rather than reserving more space for itself — not yet
  hit with the current message set (every entry in `ERROR_MESSAGES` is one
  short sentence), but worth revisiting if a longer message is ever added.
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
- **Focus moves to the first invalid field on a failed submit** — see
  `State management` below for how `data-invalid` and `validateForSubmit`
  make that possible, and the `ErrorSummary` bullets in that same section
  for how the summary complements this without replacing it.
- **`CurrencyInput`'s `type="text"` + `inputMode="decimal"` (instead of
  `type="number"`) changes its accessibility-tree role from `spinbutton` to
  `textbox`** — the tradeoff for being able to display "$5,000.00" at all,
  since a native number input strips any non-digit character, including
  "$" and thousands separators. `inputMode="decimal"` is what keeps a
  numeric-friendly virtual keyboard on mobile despite the underlying
  `type="text"`. See the `CurrencyInput` bullets in `State management` for
  the rest of the reasoning.
- **Not yet addressed, tracked for the next pass**: actual screen reader
  (VoiceOver/NVDA) and automated (axe-core/Lighthouse) testing.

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
  same reasoning behind pulling `focusFirstInvalidField` into its own
  module.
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
  afterward for the first now-invalid field and focus it — which only
  works if the DOM has actually been updated with the new `data-invalid`
  attributes by the time `validateForSubmit()` returns, not on React's own
  timing. This is React's own documented use case for `flushSync`
  ("immediately read something from the DOM, like scroll into view or
  focus an element" after a state update) — not a workaround, the
  textbook scenario.
- **`data-invalid`, not `aria-invalid`, is what the focus-jump queries
  for.** Every field component already sets `aria-invalid` for assistive
  tech, but `RadioGroup`'s individual radios deliberately don't (see
  `Accessibility approach` — it isn't a supported property on
  `role="radio"`), so a selector keyed on `aria-invalid="true"` would
  silently skip an invalid radio group. `data-invalid` is a plain,
  ARIA-unconstrained attribute every field type sets identically
  (`Text`/`Number`/`Date`/`SelectInput` on their one input,
  `RadioGroup` only on its _first_ option — an error there means nothing
  is selected, since picking any option resolves it immediately via
  `onChange`, so the first option is the sensible place to land focus),
  omitted entirely rather than set to `"false"` so
  `document.querySelector('[data-invalid="true"]')` unambiguously finds
  the first genuinely-invalid control in DOM order.
- **The `<form>` has `noValidate`.** A real bug, caught in manual testing:
  with two fields invalid at once — a too-young date of birth and a
  negative student income — submitting focused student income instead of
  date of birth, even though date of birth comes first in the form.
  Cause: `NumberInput` sets a native `min` attribute (a UX hint only — see
  `field-props.ts`), and _having_ one on any field is enough to turn on
  the browser's own native constraint validation for the whole form. A
  negative student income violates that native `min`, and the browser's
  own behavior on a native-invalid submit attempt is to block the
  `submit` event entirely — React's `onSubmit` (and everything inside it:
  `attemptSubmit`, `validateForSubmit`, `focusFirstInvalidField`) never
  ran at all — and instead focus whatever _it_ considers the first
  invalid field by its own native rules. Date of birth has no native
  attribute that can express "student must be at least 14" (that's a
  business rule, not an HTML constraint), so natively it looked
  completely valid, and native validation focused student income instead
  — skipping right past the field that should have won by DOM order.
  `noValidate` disables that native interception so the schema (and
  `focusFirstInvalidField`'s DOM-order search) is the _only_ thing
  deciding what counts as invalid and where focus goes, which was already
  the intent — `min` was only ever meant to be a soft UX nicety (arrow-key
  stepping floor), and `noValidate` is what actually keeps it from being
  more than that.
- **`useSubmitFafsaApplication`** (`src/hooks/use-submit-fafsa-application.ts`)
  owns submit _logic_, not DOM/focus: its `attemptSubmit(event)` calls
  `validateForSubmit()` and returns `false` on failure — no simulated
  request is made (the assignment's "prevent submission if there are
  validation errors" is enforced by simply never reaching that code) — or,
  on success, logs the validated, schema-transformed payload (trimmed
  strings, uppercased state code — the actual parsed data, not the raw
  draft state, "so it can be verified"), waits one second (`await new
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
  `focusFirstInvalidField()` (`src/utils/focus-first-invalid-field.ts` — a
  tiny, framework-free `document.querySelector('[data-invalid="true"]')
?.focus()`). The reasoning: "where should focus land when validation
  fails" is a property of _this specific form's rendered layout_ — a
  concern of the component that actually renders the DOM — not of a hook
  whose job is deciding success/failure and running the (simulated) API
  call. A different form built on the same hook might reasonably want
  different failure UX (an error banner instead of a focus jump, say)
  without needing to touch `useSubmitFafsaApplication` at all. Splitting
  the DOM logic into its own tiny utility (rather than inlining the
  `querySelector` call in the component) also makes its "nothing matched"
  branch trivially unit-testable in isolation
  (`focus-first-invalid-field.test.ts`) — that branch can't actually be
  triggered through the real form (a failed `validateForSubmit` always
  means _something_ is marked `data-invalid`), so it needs a fixture built
  by hand rather than a full-form scenario. One genuine subtlety this
  split surfaced: `handleSubmit` is `async` and `await`s `attemptSubmit`
  before deciding whether to focus — `await` always defers its
  continuation to a microtask _even when the awaited value is already
  resolved_, so the focus-jump runs strictly after the triggering click
  event has finished, not synchronously within it. Tests that assert on
  `document.activeElement` after a simulated click have to account for
  that (wrap the click in `await act(async () => { ... })`, not just fire
  it and assert immediately) — see `fafsa-application.test.tsx`.
- **`SubmitButton` is purely presentational** — it receives `status` as a
  prop and renders a `<button type="submit">` (disabled while submitting)
  plus a success message, both driven by that one value; it has no
  `useFafsaAppContext` call of its own. The success message region is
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
- **`ErrorSummary` is additive, not a replacement for the existing
  focus-first-invalid-field behavior.** The common WCAG/GOV.UK "error
  summary" pattern moves focus to the summary itself on a failed submit, so
  a screen reader user hears "N problems" before landing on any specific
  field. This app already has a different, explicitly-confirmed behavior
  from an earlier bug fix (the `noValidate` bullet above): focus moves
  directly to the first invalid field in DOM order — confirmed as the
  actual expected behavior during this project's own testing, not just a
  convention chosen in the abstract. Rather than override that with the
  summary-first pattern, `ErrorSummary` is deliberately a secondary,
  non-focus-stealing artifact: it renders only once `hasAttemptedSubmit` is
  true and at least one touched field still has an error, is announced via
  `role="alert"` (chosen over the persistent `aria-live="polite"` pattern
  `ShowWhen`/`SubmitButton` use, since the summary is a genuinely one-shot,
  freshly-mounted event rather than a region that already exists and gets
  repopulated), and lists every problem as an individually clickable entry
  — but never receives focus automatically itself. A screen reader user
  still gets taken straight to the first problem exactly as before, and can
  additionally reach the summary and click (or Tab to) any entry to jump to
  a different field. The tradeoff is explicit: this deviates from the more
  common "focus the summary" pattern in favor of the behavior already
  confirmed correct for this specific app, rather than treating the summary
  as an oversight needing correction.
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
- **`focusField(keypath)` (`src/utils/focus-field.ts`) is a new, parallel
  utility to `focusFirstInvalidField`, not a generalization of it** —
  `focusFirstInvalidField` finds whichever field is first, in DOM order,
  that's currently `data-invalid`; `focusField` jumps to one _specific_,
  named field regardless of its current validity, via a new
  `data-field={keypath}` attribute every field component now also sets
  (alongside its existing `data-invalid` boolean flag) unconditionally, not
  just while invalid. `RadioGroup` sets both attributes only on its first
  option, for the same reason described in the `data-invalid` bullet above
  — an error/jump-target for a radio group naturally lands on its first
  option. Each `ErrorSummary` entry's `onClick` calls
  `focusField(entry.keypath)`, and is a `type="button"` (not the default
  `type="submit"`) since it lives inside the `<form>` and would otherwise
  trigger a submit on click.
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
  — options rendered as `role="radio"` with a `role="group"` accessible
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
  message. Notably, this file does _not_ assert on focus at all anymore —
  that's no longer this hook's concern. `fafsa-application.test.tsx`
  covers what moved to the component: submitting the real, full form
  empty moves focus to the actual first field in the rendered DOM
  (`studentInfo.firstName`); a second test fills out every one of the
  ~14 real fields and submits, confirming nothing gets refocused and the
  success path completes end to end — this is also the one test in the
  suite that exercises the whole rendered form as a real user would, not
  through a minimal harness; a third test is the concrete regression
  guard for the `noValidate` bug in `State management` — fills the whole
  form validly except for an out-of-native-constraint date of birth (too
  young) _and_ an in-native-constraint negative student income, and
  confirms focus lands on date of birth specifically, since it comes
  first in the form (this test would have silently passed against the
  wrong field, or failed with focus stuck on `<body>`, before
  `noValidate` was added — the bug was actually found in manual browser
  testing first, then reproduced here by checking whether the native
  `submit` event even reached React's handler at all). `focus-first-invalid-field.test.ts` covers
  the extracted DOM utility directly: focuses the first of several
  `data-invalid="true"` elements in document order, and is a no-op when
  none exist — the "nothing invalid" branch that isn't reachable through
  the real form at all (a failed `validateForSubmit` always means
  _something_ is marked invalid), so it's tested against a hand-built
  fixture instead.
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
  `focus-first-invalid-field.test.ts`: focuses the element whose
  `data-field` matches a given keypath, and is a no-op when nothing
  matches.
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
