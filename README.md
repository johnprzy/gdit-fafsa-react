# FAFSA Application Form

An accessible, responsive React + TypeScript implementation of a multi-section FAFSA
data-entry form with real-time client-side validation. Built for a take-home technical
assignment — see `DECISIONS.md` for design rationale and trade-offs.

## Prerequisites

- [Node.js](https://nodejs.org/) 20+ (developed against v24)
- [pnpm](https://pnpm.io/) 9+ (developed against v11)

## Install

```bash
pnpm install
```

## Run (development)

```bash
pnpm dev
```

Starts the Vite dev server (default: http://localhost:5173) with hot module reloading.

## Test

```bash
pnpm test          # run the test suite once, with coverage
pnpm test:watch    # run in watch mode (no coverage, for fast local iteration)
```

Tests use [Jest](https://jestjs.io/) with [React Testing Library](https://testing-library.com/react)
and jsdom, covering validation logic, conditional field behavior, and accessible user
interactions. `pnpm test` collects code coverage on every run (text summary in the
terminal, plus HTML and lcov reports written to `coverage/`, which is gitignored).

## Lint & format

```bash
pnpm lint           # ESLint (includes eslint-plugin-jsx-a11y accessibility checks)
pnpm format          # Prettier — write formatting fixes
pnpm format:check    # Prettier — check only, no writes
```

## Build

```bash
pnpm build      # type-check and produce a production build in dist/
pnpm preview    # serve the production build locally
```

## Project status

The form is functionally complete: every FAFSA field and section (student info,
household, spouse, financial, residence), all 7 required validation rules, conditional
field visibility, currency-formatted income fields, blur-time and submit-time
validation with an error summary plus focus management, and a simulated submit flow.

Accessibility has been verified two ways: automated (Chrome DevTools Lighthouse,
accessibility category — 100/100) and manual (VoiceOver on both macOS Safari and
Chrome, across multiple rounds of testing against the actual rendered form).
Testing both browsers turned up a Chrome-only bug in native `<input type="date">`
value announcement — see `DECISIONS.md` for details. NVDA (Windows) was
not tested. See `DECISIONS.md` for full design rationale, trade-offs, and what's
still open.
