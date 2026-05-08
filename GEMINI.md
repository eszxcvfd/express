# GEMINI.md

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
tkr git diff
tkr git log -n 10
tkr ls .
tkr grep "<term>" .
tkr read <file>
tkr tsc
tkr lint
tkr test npm test
tkr test pnpm test
tkr npm test
tkr pnpm test
tkr vitest
tkr jest
tkr next build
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

## Beads (br) — Dependency-Aware Issue Tracking

Beads provides a lightweight, dependency-aware issue database and CLI (`br` - beads_rust) for selecting "ready work," setting priorities, and tracking status. It complements MCP Agent Mail's messaging and file reservations.

**Important:** `br` is non-invasive—it NEVER runs git commands automatically. You must manually commit changes after `br sync --flush-only`.

### Conventions

- **Single source of truth:** Beads for task status/priority/dependencies; Agent Mail for conversation and audit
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

**Scope boundary:** bv handles _what to work on_ (triage, priority, planning). For agent-to-agent coordination (messaging, work claiming, file reservations), use MCP Agent Mail.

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

## The Workflow: Outline First, Drill Down Second

**`srcwalk --map --scope <dir>` and `srcwalk <symbol> --scope <dir>` are your entry points.**

Use this flow for every feature, bug, bead, or polish task:

```bash
srcwalk --map --scope .                         # Start here: token-aware repo map
srcwalk "<feature-or-symbol>" --scope src/      # Search definitions/usages
srcwalk "<symbol>" --scope src/ --expand        # Inline source + callees for key hits
srcwalk "<symbol>" --callers --scope src/       # Reverse call graph
srcwalk "<symbol>" --callees --scope src/       # Forward call graph
srcwalk path/to/file.ts --deps                  # File dependency blast radius
```

Recommended first pass:

```bash
srcwalk --map --scope src/
srcwalk "auth, login, session, token" --scope src/
srcwalk "createPurchaseOrder" --scope src/ --expand
```

---

## Installation

```bash
# Rust / crates.io
cargo install srcwalk

# npm
npm install -g srcwalk

# one-off npm usage
npx srcwalk

# from source
cargo install --git https://github.com/sting8k/srcwalk --locked
```

Linux prebuilt binary example:

```bash
curl -L https://github.com/sting8k/srcwalk/releases/latest/download/srcwalk-x86_64-unknown-linux-musl.tar.gz \
  | tar xz -C ~/.local/bin
```

Agent skill:

```bash
npx skills add sting8k/srcwalk
```

---

## Command Reference

### Repository Map

| Command                      | Returns                        |
| ---------------------------- | ------------------------------ |
| `srcwalk --map --scope .`    | Token-aware directory skeleton |
| `srcwalk --map --scope src/` | Map scoped to source directory |

Examples:

```bash
srcwalk --map --scope .
srcwalk --map --scope src/
```

Use this before asking an agent to inspect the repository. It gives a cheap overview without dumping entire files.

---

### File Reading and Drill-Down

| Command                                    | Returns                                         |
| ------------------------------------------ | ----------------------------------------------- |
| `srcwalk src/auth.ts`                      | Full file if small, structural outline if large |
| `srcwalk src/auth.ts:72`                   | Focused context around a line                   |
| `srcwalk src/auth.ts --section handleAuth` | Drill into a symbol/section                     |
| `srcwalk src/auth.ts --section 72`         | Focused section around a line                   |
| `srcwalk src/auth.ts --section 44-89`      | Focused line range                              |

Examples:

```bash
srcwalk src/auth.ts
srcwalk src/auth.ts:72
srcwalk src/auth.ts --section handleAuth
srcwalk src/auth.ts --section 44-89
```

Use this instead of `cat` for large files. `srcwalk` gives outlines first and lets you drill into the specific function/class/range.

---

### Symbol Search

| Command                                                     | Returns                            |
| ----------------------------------------------------------- | ---------------------------------- |
| `srcwalk handleAuth --scope src/`                           | Definitions first, then usages     |
| `srcwalk "foo, bar" --scope src/`                           | Multi-symbol search                |
| `srcwalk handleAuth --scope src/ --expand`                  | Inline source and resolved callees |
| `srcwalk Depends --filter 'path:param_functions' --scope .` | Filtered symbol search             |

Examples:

```bash
srcwalk handleAuth --scope src/
srcwalk "auth, login, session, token" --scope src/
srcwalk createPurchaseOrder --scope src/ --expand
srcwalk Depends --filter 'path:param_functions' --scope .
```

Use this when you know or suspect a symbol name, but still want definition/usages grouped with code context.

---

### Callers — Reverse Call Graph

| Command                                                       | Returns                |
| ------------------------------------------------------------- | ---------------------- |
| `srcwalk handleAuth --callers --scope src/`                   | Direct callers         |
| `srcwalk handleAuth --callers --depth 2 --scope src/`         | Multi-hop caller graph |
| `srcwalk handleAuth --callers --count-by caller --scope src/` | Caller-grouped counts  |
| `srcwalk NewClient --callers --depth 3 --json`                | JSON caller trace      |

Examples:

```bash
srcwalk handleAuth --callers --scope src/
srcwalk createPurchaseOrder --callers --depth 2 --scope src/
srcwalk NewClient --callers --depth 3 --json
```

Use callers before changing a function that might be reused by routes, services, tests, jobs, or CLI commands.

---

### Callees — Forward Call Graph

| Command                                               | Returns                                     |
| ----------------------------------------------------- | ------------------------------------------- |
| `srcwalk handleAuth --callees --scope src/`           | Direct callees                              |
| `srcwalk handleAuth --callees --depth 2 --scope src/` | Transitive callees                          |
| `srcwalk createPurchaseOrder --callees --scope src/`  | Forward call graph for a feature entrypoint |

Examples:

```bash
srcwalk handleAuth --callees --scope src/
srcwalk createPurchaseOrder --callees --depth 2 --scope src/
```

Use callees to understand what a function triggers downstream before editing it.

---

### Dependency / Blast Radius

| Command                                            | Returns                           |
| -------------------------------------------------- | --------------------------------- |
| `srcwalk src/auth.ts --deps`                       | Imports and dependents for a file |
| `srcwalk src/orders/createPurchaseOrder.ts --deps` | File-level blast radius           |

Examples:

```bash
srcwalk src/auth.ts --deps
srcwalk src/orders/createPurchaseOrder.ts --deps
```

Use deps before editing shared files, utilities, route handlers, domain services, or data access modules.

---

## Scoping & Filtering

Always scope searches when possible:

```bash
srcwalk "login" --scope src/
srcwalk "login" --scope packages/backend/src/
srcwalk "Button" --scope apps/web/src/
```

Use multi-symbol searches to compensate for naming uncertainty:

```bash
srcwalk "inventory, stock, quantity, warehouse, movement" --scope src/
srcwalk "auth, login, session, token, jwt" --scope src/
srcwalk "purchase, order, supplier, inbound" --scope src/
```

Use filters when the repository has many noisy matches:

```bash
srcwalk Depends --filter 'path:param_functions' --scope .
```

---

## When to Use What

| Scenario                                  | Tool                            | Why                               |
| ----------------------------------------- | ------------------------------- | --------------------------------- |
| "Give me a cheap overview of the repo"    | `srcwalk --map`                 | Token-aware directory skeleton    |
| "Read this large file safely"             | `srcwalk <file>`                | Outline first, full only if small |
| "Drill into a function or line range"     | `srcwalk <file> --section ...`  | Focused context                   |
| "Find definitions/usages of `handleAuth`" | `srcwalk <symbol> --scope src/` | Definitions first, then usages    |
| "Show source and callees for this symbol" | `srcwalk <symbol> --expand`     | Inline context + calls            |
| "Who calls this function?"                | `srcwalk <symbol> --callers`    | Reverse call graph                |
| "What does this function call?"           | `srcwalk <symbol> --callees`    | Forward call graph                |
| "What files depend on this file?"         | `srcwalk <file> --deps`         | Blast radius                      |
| "Find exact `DATABASE_URL` string"        | `ripgrep`                       | Exact text search is faster       |
| "Rewrite all `unwrap()` calls"            | `ast-grep`                      | Structural refactor               |

---

## Required Agent Workflow

Before implementation:

1. Run a scoped repository map.
2. Search likely symbols and domain terms.
3. Expand the most relevant symbol results.
4. Trace callers for functions you may modify.
5. Trace callees for feature entrypoints.
6. Check file deps for shared modules.
7. Only then read full files or edit code.

Example:

```bash
srcwalk --map --scope src/
srcwalk "purchase, order, supplier, inbound" --scope src/
srcwalk createPurchaseOrder --scope src/ --expand
srcwalk createPurchaseOrder --callers --depth 2 --scope src/
srcwalk createPurchaseOrder --callees --depth 2 --scope src/
srcwalk src/orders/createPurchaseOrder.ts --deps
```

After implementation:

```bash
git diff --name-only
srcwalk changed/file.ts --deps
srcwalk changedFunction --callers --depth 2 --scope src/
```

Then run tests/checks.

---

## Understanding Output

### File Outline

Large files are summarized structurally. Expect output like:

```text
# src/auth.ts (258 lines, ~3.4k tokens)
[outline]
[1-12] imports: express(2), jsonwebtoken, @/config
[14-22] interface AuthConfig
[24-42] fn validateToken(token: string): Claims | null
[44-89] export fn handleAuth(req, res, next)
[91-258] export class AuthManager
```

Use the line ranges or symbol names to drill down:

```bash
srcwalk src/auth.ts --section handleAuth
srcwalk src/auth.ts --section 44-89
```

### Symbol Search

Symbol search prioritizes definitions, then usages. With `--expand`, it can inline source and show resolved callees.

```bash
srcwalk handleAuth --scope src/ --expand
```

### Multi-Hop Caller Output

For JSON caller traces:

```bash
srcwalk NewClient --callers --depth 3 --json
```

Useful fields:

- `edges` — caller/callee relationships
- `hop` — distance from the target symbol
- `from` / `to` — call direction
- `from_file` — file containing the caller
- `call_text` — snippet that disambiguates the call
- `stats` — edge counts and suspicious hops
- `elided` — truncated/hub-promoted data

---

## jq Quick Reference

```bash
srcwalk NewClient --callers --depth 3 --json | jq '.edges'
srcwalk NewClient --callers --depth 3 --json | jq '.edges[] | {hop, from, from_file, to}'
srcwalk NewClient --callers --depth 3 --json | jq '.stats'
srcwalk NewClient --callers --depth 3 --json | jq '.elided'
```

---

## Anti-Patterns

- **Don't** use `cat` on large files before trying `srcwalk`.
- **Don't** use `srcwalk` for exact string search when `rg` is enough.
- **Don't** use `srcwalk` for codemods; use `ast-grep`.
- **Don't** run global unscoped symbol searches if the repo is large; use `--scope`.
- **Don't** trust a single match; check definitions, usages, callers, and deps.
- **Don't** edit shared utilities without running `--deps` and `--callers`.
- **Don't** assume call graphs are perfect across dynamic dispatch, reflection, runtime routing, or framework magic.

---

## Pairing with ripgrep and ast-grep

Use `srcwalk` for code intelligence, `rg` for exact search, and `ast-grep` for structural refactors.

```bash
# srcwalk: understand code
srcwalk createPurchaseOrder --scope src/ --expand
srcwalk createPurchaseOrder --callers --depth 2 --scope src/

# rg: exact lookup
rg -n "createPurchaseOrder" src
rg -n "DATABASE_URL|JWT_SECRET|SMTP_HOST" .

# ast-grep: structural pattern
ast-grep -p 'console.log($$$ARGS)' -l ts src
ast-grep -p '$X.unwrap()' -l rust src
```

---

## Reporting Requirement

When reporting work, include:

```text
srcwalk commands used:
Relevant files found:
Symbols/functions/classes inspected:
Callers/callees checked:
Dependency/blast-radius findings:
Files changed:
Tests/checks run:
Remaining uncertainty:
```

---

## Minimal Agent Instruction

```text
Use srcwalk before reading code. Start with `srcwalk --map --scope <dir>`, then search symbols with `srcwalk <query> --scope <dir>`, drill with `--section` or `--expand`, trace impact with `--callers`, `--callees`, and `--deps`. Use ripgrep for exact text and ast-grep for structural refactors. Avoid full file reads until srcwalk narrows the target.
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
