<!--
SYNC IMPACT REPORT
==================
Version change: [unversioned template] → 1.0.0
Bump type: MINOR — first authoritative version; all placeholder content replaced with concrete principles.

Modified principles:
  [PRINCIPLE_1_NAME] → I. Code Quality
  [PRINCIPLE_2_NAME] → II. Testing Standards
  [PRINCIPLE_3_NAME] → III. User Experience Consistency
  [PRINCIPLE_4_NAME] → IV. Performance Requirements
  [PRINCIPLE_5_NAME] → removed (user specified 4 principles)

Added sections:
  - Quality Gates (replaces [SECTION_2_NAME])
  - Governance (fully resolved)

Removed sections:
  - [SECTION_3_NAME] placeholder (merged into Quality Gates)

Templates requiring updates:
  ⚠ pending  .specify/templates/plan-template.md
              → "Constitution Check" section should reference the 4 named principles (I–IV)
                and their specific gates (coverage ≥ 80 %, perf budgets, Vietnamese-only UI).
              → "Performance Goals" and "Constraints" rows are now mandatory (not NEEDS CLARIFICATION).
  ⚠ pending  .specify/templates/tasks-template.md
              → Phase N: Polish tasks should explicitly include "Vietnamese UI audit",
                "performance budget validation", and "≥ 80 % coverage gate" items.
  ✅ updated  .specify/memory/constitution.md (this file)

Deferred TODOs:
  None — all fields resolved. Ratification date set to first constitution authoring date (2026-05-07).
-->

# Vietnamese WMS Constitution

## Core Principles

### I. Code Quality

Every unit of code delivered MUST be readable, maintainable, and free of unnecessary complexity.

- Code MUST be written to be understood by the next developer, not just the author.
  Inline comments are required wherever non-obvious business logic exists.
- Functions and components MUST follow a single-responsibility rule: one function does
  one thing and can be described in a single sentence without using "and".
- Duplication is prohibited. Shared logic MUST be extracted into reusable utilities,
  services, or components before a second copy is written.
- All new code MUST pass project-configured static analysis and formatting checks
  before merge; build pipelines MUST enforce this gate automatically.
- Dead code (unreachable branches, unused imports, commented-out blocks) MUST NOT be
  committed. Removal is required, not optional.
- Complexity must be justified. Any abstraction, pattern, or layer that is not demanded
  by a current requirement MUST be documented in the plan's Complexity Tracking table
  with a clear rationale; otherwise it is rejected.

**Rationale**: Uncontrolled complexity is the primary source of defects and development
slowdowns in long-lived warehouse systems. A readable codebase enables any team member
to onboard, debug, and extend features without depending on original authors.

---

### II. Testing Standards

Automated tests are a first-class deliverable, not an afterthought.

- Every user story MUST have at least one integration or end-to-end acceptance test that
  validates the story's independent test condition as described in the spec.
- Unit tests are REQUIRED for all business logic functions (validation rules, calculations,
  status transitions, sorting/filtering logic). Pure UI rendering components are exempt.
- Overall test coverage for each feature MUST reach ≥ 80 % of business logic lines before
  the feature is considered complete. Coverage reports MUST be generated as part of CI.
- Tests MUST be written to fail before implementation begins (Red phase). No task is marked
  complete if its tests were written after the implementation.
- Test data MUST use realistic Vietnamese domain values (Vietnamese names, addresses, product
  codes, units of measure) to surface localisation and encoding edge cases early.
- Flaky tests (tests that pass and fail non-deterministically without code changes) MUST be
  fixed or quarantined within one sprint of detection. Flaky tests left unaddressed degrade
  the entire test suite's trustworthiness.

**Rationale**: A warehouse management system handles financial and operational data where
errors have direct business consequences. A mandatory coverage floor and realistic test data
prevent silent failures and localisation defects that would otherwise reach production.

---

### III. User Experience Consistency

Every screen, component, and interaction in the system MUST feel like it belongs to the
same product.

- All user-visible text — labels, headings, button captions, error messages, notification
  bodies, placeholder text, and tooltips — MUST be written in Vietnamese. No English strings
  may appear in any user-facing surface.
- Shared UI patterns (list views, detail views, forms, status badges, notifications) MUST
  use the common components defined in the application foundation. Module developers MUST
  NOT re-implement these patterns inline.
- Validation error messages MUST be field-level, inline, and in Vietnamese. They MUST appear
  without a page reload and MUST identify the specific field and the rule that was violated
  in plain language a non-technical warehouse worker can act on.
- Status values MUST be displayed as colour-coded, labelled badges. Colour alone MUST NOT
  be the sole indicator of status (the label is always required for accessibility).
- Every list view MUST default to newest-first order, provide keyword search, and support
  at least one configurable filter. These behaviours are non-negotiable for all modules.
- Navigation MUST remain consistent: the same module list, the same ordering, and the same
  active-item highlight apply on every page. Module navigation MUST NOT be restructured
  per-page.
- The application MUST be fully usable via keyboard navigation alone across all shared
  navigation, list, and form components.

**Rationale**: Warehouse staff operate under time pressure and often have varying levels of
digital literacy. A predictable, Vietnamese-first interface reduces training time, lowers
error rates, and ensures all users — regardless of technical background — can operate every
module confidently.

---

### IV. Performance Requirements

The system MUST remain responsive under the operational loads expected in a warehouse
environment.

- List search and filter operations MUST return updated results within 1 second of the user's
  last input, for datasets up to 10,000 records.
- Form validation feedback MUST appear within 500 milliseconds of the user leaving an invalid
  field or attempting to submit.
- Page transitions between modules MUST complete within 2 seconds on the target hardware
  (standard office workstations and mid-range tablets on an internal LAN).
- Notification messages MUST appear within 1 second of the triggering event.
- List views MUST use pagination or virtual scrolling; a single page MUST NOT render more
  than 100 records simultaneously in the DOM.
- Any operation that cannot complete within its budget MUST display a Vietnamese progress
  indicator. Silent hangs are not permitted.
- Performance budgets MUST be verified during the Polish phase of every feature. A feature
  that misses its budget MUST NOT be marked complete until the regression is resolved or an
  amended budget is ratified via the amendment process below.

**Rationale**: Warehouse operations are time-sensitive. A slow system creates bottlenecks
at receiving docks, packing stations, and dispatch points. These budgets reflect realistic
expectations on the hardware deployed at warehouse sites, not theoretical server benchmarks.

---

## Quality Gates

Every feature MUST pass all four gates before being marked complete.

| Gate | Criterion | Enforced By |
|------|-----------|-------------|
| Code Quality | Static analysis clean; no dead code; complexity justified | CI pipeline |
| Test Coverage | ≥ 80 % business logic coverage; all story acceptance tests passing | CI pipeline |
| UX Consistency | All text in Vietnamese; shared components used; keyboard navigable | Manual review / UI audit task |
| Performance | All response-time budgets met on target hardware | Performance task in Polish phase |

Violations of any gate MUST be resolved before the feature branch is merged. Exceptions
require a documented rationale entry in the plan's Complexity Tracking table and
explicit approval from the project lead.

---

## Governance

This constitution supersedes all other development practices, style guides, and verbal
agreements. When a conflict exists between this document and any other guidance, this
document takes precedence.

**Amendment procedure**:
1. Propose the change in writing, referencing the principle(s) affected and the rationale.
2. Identify all downstream impacts (templates, existing feature specs, in-progress beads).
3. Obtain approval from the project lead before merging the amendment.
4. Update `CONSTITUTION_VERSION` and `LAST_AMENDED_DATE`.
5. Update affected templates and document the sync status in the next Sync Impact Report.

**Versioning policy**:
- MAJOR: A principle is removed, renamed with a different meaning, or made less restrictive
  in a backward-incompatible way.
- MINOR: A new principle or section is added, or an existing principle is materially
  expanded with new non-negotiable rules.
- PATCH: Wording is clarified, typos are corrected, or rationale is expanded without
  changing the meaning of any rule.

**Compliance review**: Each feature's plan.md MUST include a Constitution Check section
that verifies alignment with all four principles before Phase 1 implementation begins.
The check MUST be revisited after Phase 1 design is complete.

**Version**: 1.0.0 | **Ratified**: 2026-05-07 | **Last Amended**: 2026-05-07
