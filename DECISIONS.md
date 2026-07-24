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

_TBD — to be documented once form fields and validation rules are implemented._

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

_TBD — tracked and reported honestly per the assignment's request, updated as work
progresses._
