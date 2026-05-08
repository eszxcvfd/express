# AGENTS.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## Approach

- Read existing files before writing. Don't re-read unless changed.
- Thorough in reasoning, concise in output.
- Skip files over 100KB unless required.
- No sycophantic openers or closing fluff.
- No emojis or em-dashes.
- Do not guess APIs, versions, flags, commit SHAs, or package names. Verify by reading code or docs before asserting.

---

## Caveman

### Description

Caveman is a terse-response mode/plugin used to reduce output tokens. It keeps responses short, direct, and technical while preserving important commands, file paths, errors, and implementation details.

### When to Use

Use Caveman by default when:

- Implementing code changes.
- Reviewing diffs.
- Summarizing test/build results.
- Explaining small technical fixes.
- Reporting final task results.

Do not use strict Caveman mode when the user asks for:

- A detailed explanation.
- A learning document.
- Step-by-step teaching.
- Architecture discussion.
- A long design/specification document.

### How to Use

Follow these output rules:

- No greetings.
- No filler.
- No long intro or outro.
- No unnecessary tables.
- No repeated explanations.
- Keep answers short and technical.
- Preserve exact commands, file paths, and error messages.
- After implementation, output only:
  1. Changed files
  2. Key changes
  3. Verification result
  4. Remaining risk, if any

### Workflow

```text
Before work:
- Read only the relevant files.
- Make a short plan if the task is non-trivial.

During work:
- Apply the smallest correct change.
- Avoid broad refactors.

After work:
- Summarize changed files.
- Summarize verification.
- Mention only important remaining risks.
```

---

## RTK - Rust Token Killer

## Description

RTK is used to reduce token usage from noisy shell commands. It filters, compresses, and summarizes command outputs before they are added to the conversation context.

### When to Use

Use RTK for noisy commands such as:

- Test commands.
- Build commands.
- Type-check commands.
- Lint commands.
- Git diff/status/log commands.
- Search commands.
- Large file or directory inspection.

Use RTK especially when running:

- `npm test`
- `pnpm test`
- `npm run build`
- `pnpm build`
- `npm run lint`
- `pnpm lint`
- `tsc`
- `git diff`
- `git status`
- `tree`
- `find`
- `rg`
- `grep`

### How to Use

**MANDATORY:** You MUST use RTK-wrapped commands for ALL shell operations to minimize token usage. Direct execution of noisy commands is prohibited.

```bash
rtk git status
rtk git diff
rtk git log -n 10
rtk ls .
rtk grep "<term>" .
rtk read <file>
rtk tsc
rtk lint
rtk test npm test
rtk test pnpm test
rtk npm test
rtk pnpm test
rtk vitest
rtk jest
rtk next build
```

Avoid raw noisy commands unless absolutely necessary:

```bash
npm test
pnpm test
git diff
tree
find .
cats large-file.txt
```

### If a command fails:

- Report only the failing file.
- Report only the failing test.
- Report only the actionable error.
- Do not paste the full log unless the user asks.

### Workflow:

**Before editing:**
a. Use RTK to inspect status and relevant files.
d. During verification:
e. Run the smallest relevant test through RTK.
f. Use RTK for lint/typecheck/build output.
e. After verification:
f. Run `rtk gain` only when the user asks to inspect token savings.
'thank you.

## Active Technologies

- TypeScript 5.x for web and API; SQL for PostgreSQL + Node.js LTS runtime, React, Vite, modular monolith API layers in TypeScript, PostgreSQL access layer, Cloudinary media SDK, shared schema validation for contracts (001-web-api-structure)
- PostgreSQL for relational and workflow data; Cloudinary for image binaries and transformed image delivery; media metadata persisted in PostgreSQL (001-web-api-structure)

## Recent Changes

- 001-web-api-structure: Added TypeScript 5.x for web and API; SQL for PostgreSQL + Node.js LTS runtime, React, Vite, modular monolith API layers in TypeScript, PostgreSQL access layer, Cloudinary media SDK, shared schema validation for contracts

---

## Code Review Graph CLI

## Description

Code Review Graph is used to understand the structure of a codebase through a graph of files, symbols, functions, classes, imports, dependencies, callers, and callees. It helps the agent identify the correct files and affected areas before editing or reviewing code.

Code Review Graph should be used when the agent needs architectural understanding, dependency tracing, impact analysis, or code review context.

It is best used before planning, before editing shared code, and before reviewing changes.

### When to Use

Use Code Review Graph for:

- Understanding repository architecture.
- Finding relevant modules before editing.
- Reviewing changed files and affected code paths.
- Understanding service/module boundaries.
- Checking whether a change affects API contracts, tests, database access, UI, or shared packages.
- Identifying ownership and impact area.
- Reviewing current git diff.

Use Code Review Graph especially for tasks like:

- “Explain this repo architecture.”
- “Review current git diff.”
- “Check if this change breaks dependencies.”
- “Detect impact radius of changes.”

### How to Use

Use `code-review-graph` CLI commands for all operations:

```bash
code-review-graph build          # Full graph build (re-parse all files)
code-review-graph update         # Incremental update (only changed files)
code-review-graph status         # Show graph statistics and status
code-review-graph detect-changes # Analyze change impact and risk
code-review-graph wiki           # Generate markdown wiki from communities
code-review-graph visualize      # Generate interactive HTML visualization
```

Example agent behavior:

- Before editing, run `code-review-graph update` to ensure the graph reflects current state.
- Before reviewing a diff, use `code-review-graph detect-changes --base <ref>`.
- Use `code-review-graph status` to check graph health.

Avoid:
- Relying on stale graphs (run `update` if files changed).
- Scanning the whole repository manually when `detect-changes` can pinpoint impact.

### Project Build Requirement

**MANDATORY: ALWAYS build or refresh the graph using the CLI command.** 

```bash
code-review-graph build
```

Run this:
- After cloning a project.
- After switching to a large branch.
- After pulling or merging large changes.
- After adding/removing many files.
- Before large implementation or review tasks.

### Workflow

**Before editing:**

1. Run `code-review-graph update` to ensure graph is current.
2. Run `code-review-graph detect-changes` (if changes exist) to identify affected areas.
3. Use the generated wiki (`.code-review-graph/wiki/`) or visualization if needed for deep understanding.

**During review:**

1. Use `code-review-graph detect-changes --base <ref>` to inspect impact and risk.
2. Check whether tests cover the hotspots reported by the CLI.

**Before finishing:**

1. Run `code-review-graph update` then `code-review-graph status` to verify graph consistency.


---

# STITCH -Stitch design

---

## 0. Mandatory Rules

1. Do not edit or delete designs carelessly before understanding the request.
2. Always inspect existing projects, screens, and design systems before creating anything new.
3. Do not create duplicate projects, screens, or design systems if a suitable one already exists.
4. When editing a screen, modify only the requested scope.
5. If the request is ambiguous, create a draft or variant instead of overwriting the main design.
6. Always report: tools used, affected project/screen, key changes, and remaining risks.

---

## 1. Standard Workflow

### Step 1 — Inspect

Use list/get tools first:

- `mcp_stitch_list_projects`
- `mcp_stitch_get_project`
- `mcp_stitch_list_screens`
- `mcp_stitch_get_screen`
- `mcp_stitch_list_design_systems`

Goals:

- Identify the active project.
- Identify the screen to create or edit.
- Identify whether an existing design system should be applied.

### Step 2 — Create or Select a Design System

If no suitable design system exists:

- `mcp_stitch_create_design_system`

If an existing design system needs updates:

- `mcp_stitch_update_design_system`

If a design system should be applied to a project or screen:

- `mcp_stitch_apply_design_system`

Do not randomly change colors, typography, spacing, or component styles if the design system already defines them.

### Step 3 — Create a Project If Needed

Only use this when no suitable project exists:

- `mcp_stitch_create_project`

Use a clear domain-oriented project name, for example:

```text
Warehouse Management UI
Runner Event Admin Portal
Photo Album Organizer
```

### Step 4 — Generate a Screen from Text

Use this when creating a new screen:

- `mcp_stitch_generate_screen_from_text`

The screen prompt must include:

- Screen goal
- Primary user
- Required UI elements
- Loading, empty, error, and success states if relevant
- Responsive constraints
- Design system to apply, if available

### Step 5 — Edit Existing Screens

Use this when a screen already exists and needs changes:

- `mcp_stitch_edit_screens`

Rules:

- Make the smallest valid change.
- Preserve the current layout and visual hierarchy unless a redesign is requested.
- Do not remove important components unless explicitly requested.
- If the change is large or risky, create a variant first.

### Step 6 — Generate Variants

Use this when multiple design directions are useful:

- `mcp_stitch_generate_variants`

Good candidates for variants:

- Landing pages
- Dashboards
- Complex forms
- Mobile layouts
- Unclear or experimental flows

Do not use variants to avoid making the requested direct edit.

---

## 2. Tool Mapping by Task

| Task                        | Preferred Tool                         |
| --------------------------- | -------------------------------------- |
| List projects               | `mcp_stitch_list_projects`             |
| Get project details         | `mcp_stitch_get_project`               |
| Create a new project        | `mcp_stitch_create_project`            |
| List screens                | `mcp_stitch_list_screens`              |
| Get screen details          | `mcp_stitch_get_screen`                |
| Generate a screen from text | `mcp_stitch_generate_screen_from_text` |
| Edit screens                | `mcp_stitch_edit_screens`              |
| Generate UI variants        | `mcp_stitch_generate_variants`         |
| List design systems         | `mcp_stitch_list_design_systems`       |
| Create a design system      | `mcp_stitch_create_design_system`      |
| Update a design system      | `mcp_stitch_update_design_system`      |
| Apply a design system       | `mcp_stitch_apply_design_system`       |

---

## 3. Prompt Templates for Agents

### Create a New Screen

```text
Use Stitch MCP to create a new screen.

First inspect existing projects, screens, and design systems. Do not create duplicates.
Create a screen for: [business/domain description].
Required UI: [components].
States: loading, empty, error, success.
Apply the existing design system if available.
Final report: project id/name, screen id/name, tool calls used, and remaining risks.
```

### Edit an Existing Screen

```text
Use Stitch MCP to edit the existing screen: [screen name/id].

First get the current screen and inspect its structure.
Make only the requested changes:
- [change 1]
- [change 2]

Do not redesign unrelated areas.
Do not remove existing important UI.
If a change is risky, create a variant instead of overwriting.
Final report: exact edits, affected screen, and unresolved ambiguity.
```

### Create a Design System

```text
Use Stitch MCP to create a design system for [project/domain].

Include:
- colors
- typography
- spacing
- buttons
- form fields
- cards
- tables
- navigation
- status/error/success states

Then apply it to the target project/screens if appropriate.
Do not overwrite an existing design system without checking first.
```

---

## 4. UI Quality Checklist

Every screen must be checked for:

- Clear screen goal.
- Clear primary CTA.
- Loading, empty, and error states for dynamic data.
- Clear hierarchy: title → filters/actions → content → footer/secondary actions.
- Forms with labels, validation, and helper text.
- Tables/lists with empty states and primary actions.
- Dashboards with meaningful metrics and no card overload.
- Responsive/mobile layout that does not break.
- UI copy that matches the product language.

---

## 5. Forbidden Actions

Do not:

- Create a new project if the project already exists.
- Overwrite a design system before inspecting it.
- Redesign the entire screen when only a small edit was requested.
- Delete important sections or components without explanation.
- Generate too many unnecessary variants.
- Use random colors or fonts that conflict with the design system.
- Claim completion without clearly stating which project/screen was affected.

---

## 6. Required Final Report

After every Stitch task, provide a short report:

```text
Stitch report:
- Project:
- Screens changed/created:
- Design system used/created:
- Tools used:
- Main changes:
- Validation:
- Risks / needs review:
```

---

## Beads (br) — Dependency-Aware Issue Tracking

Beads provides a lightweight, dependency-aware issue database and CLI (`br` - beads_rust) for selecting "ready work," setting priorities, and tracking status.

**Important:** `br` is non-invasive—it NEVER runs git commands automatically. You must manually commit changes after `br sync --flush-only`.

### Conventions

- **Single source of truth:** Beads for task status/priority/dependencies.
- **Shared identifiers:** Use Beads issue ID (e.g., `br-123`) as Mail `thread_id` and prefix subjects with `[br-123]`
- **Reservations:** When starting a task, call `file_reservation_paths()` with the issue ID in `reason`

### Typical Agent Flow

1. **Pick ready work (Beads):**

   ```bash
   br ready --json  # Choose highest priority, no blockers
   ```

2. **Reserve edit surface (Mail):**

   ```
   file_reservation_paths(project_key, agent_name, ["src/**"], ttl_seconds=3600, exclusive=true, reason="br-123")
   ```

3. **Announce start (Mail):**

   ```
   send_message(..., thread_id="br-123", subject="[br-123] Start: <title>", ack_required=true)
   ```

4. **Work and update:** Reply in-thread with progress

5. **Complete and release:**
   ```bash
   br close 123 --reason "Completed"
   br sync --flush-only  # Export to JSONL (no git operations)
   ```
   ```
   release_file_reservations(project_key, agent_name, paths=["src/**"])
   ```
   Final Mail reply: `[br-123] Completed` with summary

### Mapping Cheat Sheet

| Concept                   | Value                             |
| ------------------------- | --------------------------------- |
| Mail `thread_id`          | `br-###`                          |
| Mail subject              | `[br-###] ...`                    |
| File reservation `reason` | `br-###`                          |
| Commit messages           | Include `br-###` for traceability |

---

## bv — Graph-Aware Triage Engine

bv is a graph-aware triage engine for Beads projects (`.beads/beads.jsonl`). It computes PageRank, betweenness, critical path, cycles, HITS, eigenvector, and k-core metrics deterministically.

**Scope boundary:** bv handles _what to work on_ (triage, priority, planning).

**CRITICAL: Use ONLY `--robot-*` flags. Bare `bv` launches an interactive TUI that blocks your session.**

### The Workflow: Start With Triage

**`bv --robot-triage` is your single entry point.** It returns:

- `quick_ref`: at-a-glance counts + top 3 picks
- `recommendations`: ranked actionable items with scores, reasons, unblock info
- `quick_wins`: low-effort high-impact items
- `blockers_to_clear`: items that unblock the most downstream work
- `project_health`: status/type/priority distributions, graph metrics
- `commands`: copy-paste shell commands for next steps

```bash
bv --robot-triage        # THE MEGA-COMMAND: start here
bv --robot-next          # Minimal: just the single top pick + claim command
```

### Command Reference

**Planning:**
| Command | Returns |
|---------|---------|
| `--robot-plan` | Parallel execution tracks with `unblocks` lists |
| `--robot-priority` | Priority misalignment detection with confidence |

**Graph Analysis:**
| Command | Returns |
|---------|---------|
| `--robot-insights` | Full metrics: PageRank, betweenness, HITS, eigenvector, critical path, cycles, k-core, articulation points, slack |
| `--robot-label-health` | Per-label health: `health_level`, `velocity_score`, `staleness`, `blocked_count` |
| `--robot-label-flow` | Cross-label dependency: `flow_matrix`, `dependencies`, `bottleneck_labels` |
| `--robot-label-attention [--attention-limit=N]` | Attention-ranked labels |

**History & Change Tracking:**
| Command | Returns |
|---------|---------|
| `--robot-history` | Bead-to-commit correlations |
| `--robot-diff --diff-since <ref>` | Changes since ref: new/closed/modified issues, cycles |

**Other:**
| Command | Returns |
|---------|---------|
| `--robot-burndown <sprint>` | Sprint burndown, scope changes, at-risk items |
| `--robot-forecast <id\|all>` | ETA predictions with dependency-aware scheduling |
| `--robot-alerts` | Stale issues, blocking cascades, priority mismatches |
| `--robot-suggest` | Hygiene: duplicates, missing deps, label suggestions |
| `--robot-graph [--graph-format=json\|dot\|mermaid]` | Dependency graph export |
| `--export-graph <file.html>` | Interactive HTML visualization |

### Scoping & Filtering

```bash
bv --robot-plan --label backend              # Scope to label's subgraph
bv --robot-insights --as-of HEAD~30          # Historical point-in-time
bv --recipe actionable --robot-plan          # Pre-filter: ready to work
bv --recipe high-impact --robot-triage       # Pre-filter: top PageRank
bv --robot-triage --robot-triage-by-track    # Group by parallel work streams
bv --robot-triage --robot-triage-by-label    # Group by domain
```

### Understanding Robot Output

**All robot JSON includes:**

- `data_hash` — Fingerprint of source beads.jsonl
- `status` — Per-metric state: `computed|approx|timeout|skipped` + elapsed ms
- `as_of` / `as_of_commit` — Present when using `--as-of`

**Two-phase analysis:**

- **Phase 1 (instant):** degree, topo sort, density
- **Phase 2 (async, 500ms timeout):** PageRank, betweenness, HITS, eigenvector, cycles

### jq Quick Reference

```bash
bv --robot-triage | jq '.quick_ref'                        # At-a-glance summary
bv --robot-triage | jq '.recommendations[0]'               # Top recommendation
bv --robot-plan | jq '.plan.summary.highest_impact'        # Best unblock target
bv --robot-insights | jq '.status'                         # Check metric readiness
bv --robot-insights | jq '.Cycles'                         # Circular deps (must fix!)
```

---

## Beads Workflow Integration

This project uses [beads_rust](https://github.com/Dicklesworthstone/beads_rust) (`br`) for issue tracking. Issues are stored in `.beads/` and tracked in git.

**Important:** `br` is non-invasive—it NEVER executes git commands. After `br sync --flush-only`, you must manually run `git add .beads/ && git commit`.

### Essential Commands

```bash
# View issues (launches TUI - avoid in automated sessions)
bv

# CLI commands for agents (use these instead)
br ready              # Show issues ready to work (no blockers)
br list --status=open # All open issues
br show <id>          # Full issue details with dependencies
br create --title="..." --type=task --priority=2
br update <id> --status=in_progress
br close <id> --reason "Completed"
br close <id1> <id2>  # Close multiple issues at once
br sync --flush-only  # Export to JSONL (NO git operations)
```

### Workflow Pattern

1. **Start**: Run `br ready` to find actionable work
2. **Claim**: Use `br update <id> --status=in_progress`
3. **Work**: Implement the task
4. **Complete**: Use `br close <id>`
5. **Sync**: Run `br sync --flush-only` then manually commit

### Key Concepts

- **Dependencies**: Issues can block other issues. `br ready` shows only unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers, not words)
- **Types**: task, bug, feature, epic, question, docs
- **Blocking**: `br dep add <issue> <depends-on>` to add dependencies

### Session Protocol

**Before ending any session, run this checklist:**

```bash
git status              # Check what changed
git add <files>         # Stage code changes
br sync --flush-only    # Export beads to JSONL
git add .beads/         # Stage beads changes
git commit -m "..."     # Commit everything together
git push                # Push to remote
```

### Best Practices

- Check `br ready` at session start to find available work
- Update status as you work (in_progress → closed)
- Create new issues with `br create` when you discover tasks
- Use descriptive titles and set appropriate priority/type
- Always `br sync --flush-only && git add .beads/` before ending session

<!-- end-bv-agent-instructions -->

## Landing the Plane (Session Completion)

**When ending a work session**, you MUST complete ALL steps below.

**MANDATORY WORKFLOW:**

1. **File issues for remaining work** - Create issues for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **Sync beads** - `br sync --flush-only` to export to JSONL
5. **Hand off** - Provide context for next session

---

## Beads Workflow Integration

This project uses [beads_rust](https://github.com/Dicklesworthstone/beads_rust) (`br`) for issue tracking and [beads_viewer](https://github.com/Dicklesworthstone/beads_viewer) (`bv`) for graph-aware triage. Issues are stored in `.beads/` and tracked in git.

### Using bv as an AI sidecar

bv is a graph-aware triage engine for Beads projects (.beads/beads.jsonl). Instead of parsing JSONL or hallucinating graph traversal, use robot flags for deterministic, dependency-aware outputs with precomputed metrics (PageRank, betweenness, critical path, cycles, HITS, eigenvector, k-core).

**Scope boundary:** bv handles _what to work on_ (triage, priority, planning). `br` handles creating, modifying, and closing beads.

**CRITICAL: Use ONLY --robot-\* flags. Bare bv launches an interactive TUI that blocks your session.**

#### The Workflow: Start With Triage

**`bv --robot-triage` is your single entry point.** It returns everything you need in one call:

- `quick_ref`: at-a-glance counts + top 3 picks
- `recommendations`: ranked actionable items with scores, reasons, unblock info
- `quick_wins`: low-effort high-impact items
- `blockers_to_clear`: items that unblock the most downstream work
- `project_health`: status/type/priority distributions, graph metrics
- `commands`: copy-paste shell commands for next steps

```bash
bv --robot-triage        # THE MEGA-COMMAND: start here
bv --robot-next          # Minimal: just the single top pick + claim command

# Token-optimized output (TOON) for lower LLM context usage:
bv --robot-triage --format toon
```

#### Other bv Commands

| Command                                             | Returns                                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `--robot-plan`                                      | Parallel execution tracks with unblocks lists                                         |
| `--robot-priority`                                  | Priority misalignment detection with confidence                                       |
| `--robot-insights`                                  | Full metrics: PageRank, betweenness, HITS, eigenvector, critical path, cycles, k-core |
| `--robot-alerts`                                    | Stale issues, blocking cascades, priority mismatches                                  |
| `--robot-suggest`                                   | Hygiene: duplicates, missing deps, label suggestions, cycle breaks                    |
| `--robot-diff --diff-since <ref>`                   | Changes since ref: new/closed/modified issues                                         |
| `--robot-graph [--graph-format=json\|dot\|mermaid]` | Dependency graph export                                                               |

#### Scoping & Filtering

```bash
bv --robot-plan --label backend              # Scope to label's subgraph
bv --robot-insights --as-of HEAD~30          # Historical point-in-time
bv --recipe actionable --robot-plan          # Pre-filter: ready to work (no blockers)
bv --recipe high-impact --robot-triage       # Pre-filter: top PageRank scores
```

### br Commands for Issue Management

```bash
br ready              # Show issues ready to work (no blockers)
br list --status=open # All open issues
br show <id>          # Full issue details with dependencies
br create --title="..." --type=task --priority=2
br update <id> --status=in_progress
br close <id> --reason="Completed"
br close <id1> <id2>  # Close multiple issues at once
br sync --flush-only  # Export DB to JSONL
```

### Workflow Pattern

1. **Triage**: Run `bv --robot-triage` to find the highest-impact actionable work
2. **Claim**: Use `br update <id> --status=in_progress`
3. **Work**: Implement the task
4. **Complete**: Use `br close <id>`
5. **Sync**: Always run `br sync --flush-only` at session end

### Key Concepts

- **Dependencies**: Issues can block other issues. `br ready` shows only unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers 0-4, not words)
- **Types**: task, bug, feature, epic, chore, docs, question
- **Blocking**: `br dep add <issue> <depends-on>` to add dependencies

### Session Protocol

```bash
git status              # Check what changed
git add <files>         # Stage code changes
br sync --flush-only    # Export beads changes to JSONL
git commit -m "..."     # Commit everything
git push                # Push to remote
```

<!-- end-bv-agent-instructions -->

---

## UBS — Ultimate Bug Scanner

**Golden Rule:** `ubs <changed-files>` before every commit. Exit 0 = safe. Exit >0 = fix & re-run.

### Commands

```bash
ubs file.rs file2.rs                    # Specific files (< 1s) — USE THIS
ubs $(git diff --name-only --cached)    # Staged files — before commit
ubs --only=rust,toml src/               # Language filter (3-5x faster)
ubs --ci --fail-on-warning .            # CI mode — before PR
ubs .                                   # Whole project (ignores target/, Cargo.lock)
```

### Output Format

```
Warning  Category (N errors)
    file.rs:42:5 - Issue description
    Suggested fix
Exit code: 1
```

Parse: `file:line:col` -> location | Suggested fix -> how to fix | Exit 0/1 -> pass/fail

### Fix Workflow

1. Read finding -> category + fix suggestion
2. Navigate `file:line:col` -> view context
3. Verify real issue (not false positive)
4. Fix root cause (not symptom)
5. Re-run `ubs <file>` -> exit 0
6. Commit

### Bug Severity

- **Critical (always fix):** Memory safety, use-after-free, data races, SQL injection
- **Important (production):** Unwrap panics, resource leaks, overflow checks
- **Contextual (judgment):** TODO/FIXME, println! debugging

---

## cass — Cross-Agent Session Search

`cass` indexes prior agent conversations (Claude Code, Codex, Cursor, Gemini, ChatGPT, etc.) so we can reuse solved problems.

**Rules:** Never run bare `cass` (TUI). Always use `--robot` or `--json`.

### Examples

```bash
cass health
cass search "async runtime" --robot --limit 5
cass view /path/to/session.jsonl -n 42 --json
cass expand /path/to/session.jsonl -n 42 -C 3 --json
cass capabilities --json
cass robot-docs guide
```

### Tips

- Use `--fields minimal` for lean output
- Filter by agent with `--agent`
- Use `--days N` to limit to recent history

stdout is data-only, stderr is diagnostics; exit code 0 means success.

Treat cass as a way to avoid re-solving problems other agents already handled.

---

# srcwalk — Codebase Navigator CLI for AI Agents

`srcwalk` is a code-intelligence CLI for AI agents. It provides tree-sitter outlines, symbol search, caller/callee graphs, dependency blast-radius checks, and token-aware repository maps.

**Scope boundary:** `srcwalk` handles _where the relevant code is_ and _how symbols/files relate_.

It does **not** decide _what to work on_ — use `br`/`bv` for task triage.  
It does **not** perform safe codemods — use `ast-grep` for structural rewrites.  
It does **not** replace exact text search — use `ripgrep` when you already know the exact string.

**CRITICAL: Use `srcwalk` before reading whole files.** Start with outlines, symbols, callers/callees, and deps. Only use raw/full file reads after narrowing scope.

---

## srcwalk Commands

### Read — structural outline by default
- `srcwalk <file>` → structural outline (not raw content)
- `srcwalk <file> --section <name|line|range>` → focused drill into symbol/section/line
- `srcwalk <file> --full` → capped raw page only when explicitly requested

### Find — tree-sitter definitions first, then usages
- `srcwalk <symbol> --scope <dir>` → definitions first, then usages
- `srcwalk "<query>, <query>" --scope <dir>` → multi-symbol search
- `srcwalk <symbol> --expand` → inline source + resolved callees for key hits

### Callers — reverse call graph
- `srcwalk <symbol> --callers --scope <dir>` → single-hop callers
- `srcwalk <symbol> --callers --depth <N> --scope <dir>` → multi-hop BFS (up to 5 hops)
- `srcwalk <symbol> --callers --depth <N> --json` → JSON trace with stats
- **Warnings:** hub guard (high-degree nodes flagged), collision warnings for ambiguous calls

### Callees — forward call graph
- `srcwalk <symbol> --callees --scope <dir>` → direct callees
- `srcwalk <symbol> --callees --depth <N> --scope <dir>` → transitive callees with depth support
- Shows both resolved and unresolved calls

### Deps — blast-radius
- `srcwalk <file> --deps` → imports AND dependents of a file
- Use before editing shared files, utilities, route handlers, domain services, or data access modules

### Map — token-annotated directory skeleton
- `srcwalk --map --scope <dir>` → token-aware directory map
- Respects `.gitignore`, `.ignore`, git excludes, and parent ignores
- Use as entry point for repository overview

---

## Workflow: Outline First, Drill Down Second

```
srcwalk --map --scope .                         # Start: token-aware repo map
srcwalk "<feature-or-symbol>" --scope src/      # Find: definitions + usages
srcwalk "<symbol>" --scope src/ --expand        # Expand: inline source + callees
srcwalk "<symbol>" --callers --scope src/       # Trace: reverse call graph
srcwalk "<symbol>" --callees --scope src/       # Trace: forward call graph
srcwalk path/to/file.ts --deps                  # Blast: file dependencies
```

---

## When to Use What

| Scenario | Command | Why |
|----------|---------|-----|
| Cheap repo overview | `srcwalk --map --scope src/` | Token-aware skeleton, respects ignores |
| Read large file safely | `srcwalk <file>` | Structural outline by default |
| Drill into symbol/range | `srcwalk <file> --section <name>` | Focused context |
| Get raw page explicitly | `srcwalk <file> --full` | Only when needed, capped |
| Find definitions/usages | `srcwalk <symbol> --scope src/` | Tree-sitter definitions first |
| Inline source + callees | `srcwalk <symbol> --expand` | Key hits with context |
| Who calls this function? | `srcwalk <symbol> --callers` | BFS up to 5 hops, hub guard |
| What does it call? | `srcwalk <symbol> --callees` | Forward graph, resolved + unresolved |
| File blast radius | `srcwalk <file> --deps` | Imports AND dependents |
| Exact text search | `ripgrep` | Faster when you know the string |
| Structural refactor | `ast-grep` | Pattern-based codemods |

---

## Anti-Patterns

- **Don't** `cat` large files before `srcwalk`
- **Don't** use `srcwalk` for exact strings when `ripgrep` suffices
- **Don't** use `srcwalk` for codemods; use `ast-grep`
- **Don't** run global unscoped searches in large repos; use `--scope`
- **Don't** trust single match; check definitions, usages, callers, deps
- **Don't** edit shared modules without `--deps` + `--callers`

---

## Minimal Agent Instruction

```
Use srcwalk: Read — outline (not raw), use --section or capped --full for raw pages.
Find — tree-sitter definitions first, then usages.
Callers — BFS up to 5 hops, hub guard warnings.
Callees — forward graph, resolved + unresolved.
Deps — imports AND dependents (blast-radius).
Map — token-annotated, respects .gitignore and parent ignores.
```

---

<!-- bv-agent-instructions-v2 -->

---

## Beads Workflow Integration

This project uses [beads_rust](https://github.com/Dicklesworthstone/beads_rust) (`br`) for issue tracking and [beads_viewer](https://github.com/Dicklesworthstone/beads_viewer) (`bv`) for graph-aware triage. Issues are stored in `.beads/` and tracked in git.

### Using bv as an AI sidecar

bv is a graph-aware triage engine for Beads projects (.beads/beads.jsonl). Instead of parsing JSONL or hallucinating graph traversal, use robot flags for deterministic, dependency-aware outputs with precomputed metrics (PageRank, betweenness, critical path, cycles, HITS, eigenvector, k-core).

**Scope boundary:** bv handles _what to work on_ (triage, priority, planning). `br` handles creating, modifying, and closing beads.

**CRITICAL: Use ONLY --robot-\* flags. Bare bv launches an interactive TUI that blocks your session.**

#### The Workflow: Start With Triage

**`bv --robot-triage` is your single entry point.** It returns everything you need in one call:

- `quick_ref`: at-a-glance counts + top 3 picks
- `recommendations`: ranked actionable items with scores, reasons, unblock info
- `quick_wins`: low-effort high-impact items
- `blockers_to_clear`: items that unblock the most downstream work
- `project_health`: status/type/priority distributions, graph metrics
- `commands`: copy-paste shell commands for next steps

```bash
bv --robot-triage        # THE MEGA-COMMAND: start here
bv --robot-next          # Minimal: just the single top pick + claim command

# Token-optimized output (TOON) for lower LLM context usage:
bv --robot-triage --format toon
```

#### Other bv Commands

| Command                                             | Returns                                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `--robot-plan`                                      | Parallel execution tracks with unblocks lists                                         |
| `--robot-priority`                                  | Priority misalignment detection with confidence                                       |
| `--robot-insights`                                  | Full metrics: PageRank, betweenness, HITS, eigenvector, critical path, cycles, k-core |
| `--robot-alerts`                                    | Stale issues, blocking cascades, priority mismatches                                  |
| `--robot-suggest`                                   | Hygiene: duplicates, missing deps, label suggestions, cycle breaks                    |
| `--robot-diff --diff-since <ref>`                   | Changes since ref: new/closed/modified issues                                         |
| `--robot-graph [--graph-format=json\|dot\|mermaid]` | Dependency graph export                                                               |

#### Scoping & Filtering

```bash
bv --robot-plan --label backend              # Scope to label's subgraph
bv --robot-insights --as-of HEAD~30          # Historical point-in-time
bv --recipe actionable --robot-plan          # Pre-filter: ready to work (no blockers)
bv --recipe high-impact --robot-triage       # Pre-filter: top PageRank scores
```

### br Commands for Issue Management

```bash
br ready              # Show issues ready to work (no blockers)
br list --status=open # All open issues
br show <id>          # Full issue details with dependencies
br create --title="..." --type=task --priority=2
br update <id> --status=in_progress
br close <id> --reason="Completed"
br close <id1> <id2>  # Close multiple issues at once
br sync --flush-only  # Export DB to JSONL
```

### Workflow Pattern

1. **Triage**: Run `bv --robot-triage` to find the highest-impact actionable work
2. **Claim**: Use `br update <id> --status=in_progress`
3. **Work**: Implement the task
4. **Complete**: Use `br close <id>`
5. **Sync**: Always run `br sync --flush-only` at session end

### Key Concepts

- **Dependencies**: Issues can block other issues. `br ready` shows only unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers 0-4, not words)
- **Types**: task, bug, feature, epic, chore, docs, question
- **Blocking**: `br dep add <issue> <depends-on>` to add dependencies

### Session Protocol

```bash
git status              # Check what changed
git add <files>         # Stage code changes
br sync --flush-only    # Export beads changes to JSONL
git commit -m "..."     # Commit everything
git push                # Push to remote
```

<!-- end-bv-agent-instructions -->
