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

This section covers what's implemented so far — the text/number/date field
primitives (`TextInput`/`NumberInput`/`DateInput`) and their error wiring.
Radio groups, the state dropdown, an error summary, and full-form
screen-reader/keyboard testing are deferred to a follow-up pass, along with
the rest of this document.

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
- **Not yet addressed, tracked for the next pass**: an error summary
  (WCAG 2.1 AA success criterion 3.3.1, "Error Identification," benefits
  from a single landmark listing every error with links to each field);
  focus management on failed submit; actual screen reader (VoiceOver/NVDA)
  and automated (axe-core/Lighthouse) testing, which only makes sense once
  the form is submittable end-to-end.

## State management

Plain React context + `useReducer`, no form library. This section covers
the `FafsaAppProvider`/`useField` layer and every field type built on it so
far — text/number/date inputs, radio groups, the state dropdown, and the
`ShowWhen` conditional-visibility wrapper; submit handling and an error
summary are still a follow-up.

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
  conditional-fields idea directly: `<ShowWhen when={(app) =>
app.maritalStatus === 'married'}>...</ShowWhen>` reads the live `app`
  straight from context (via the same `useFafsaAppContext` guard `useField`
  uses) and renders its children only while the predicate holds, so wiring
  the spouse fieldset and the parent-income field to their gating status
  is a one-line wrap at each call site in `fafsa-application.tsx` rather
  than each field needing its own visibility logic. **Hiding a section
  does not clear its stored values** — a hidden field's data just stops
  being rendered; it's still sitting in context state, untouched. This is
  safe, not an oversight: the cross-section rules that gate those fields'
  required-ness already only look at spouse/parent-income data when their
  gating condition holds (see `crossSectionRules` in
  `fafsa-application.schema.ts`), so a stale `spouse.firstName` left over
  from a moment when `maritalStatus` was `'married'` produces no error
  once it's back to `'single'` — and if the user flips back to married,
  whatever they'd typed is still there instead of being wiped.

See `Validation strategy` above for the closely related note on why a
blurred-but-blank field must commit `''`/`null` rather than `undefined`.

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
- Further test-strategy decisions (whether automated accessibility checks
  like `axe-core` are integrated) are TBD until the form is submittable
  end-to-end.

## Time spent

1hr 30min - Schema definition and validation logic
1hr 15min - Typed keypaths, form context/reducer/hook, text/number/date inputs
1hr 10min - Radio group, select dropdown, and conditional-field visibility
20min - Safari keyboard-nav caveat write-up; ShowWhen live-region announcement
