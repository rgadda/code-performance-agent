---
name: code-performance-agent
description: Produce a tiered code audit (performance, security, quality, correctness) across Python, TypeScript/JavaScript, Go, Java with per-finding effort estimates and per-language benchmark kits. Use when the user asks for a code audit, perf review, security scan, quality assessment, or says things like "scan the code", "review the repo", "find bottlenecks", "audit this codebase", or invokes /scan-code.
license: MIT
allowed-tools: Bash, Read, Grep, Glob, Agent, Write
---

# code-performance-agent

A tiered code audit for Python, TypeScript/JavaScript, Go, Java (+ generic fallback). Produces a single `findings.md` at the repo root with three tiers (Quick Wins / Medium / Hard Bottlenecks), every performance finding carrying a `How to verify` line, and per-language benchmark kits so perf claims are testable.

## When to activate

Trigger phrases: "audit this code", "scan for perf issues", "code quality review", "find bottlenecks", "security scan", "review the repo for issues", "where are the slow paths", or an explicit `/scan-code` invocation.

Do **not** activate for narrow questions like "is this one function slow" — those are better served by direct profiling guidance, not a full-repo audit.

## How to run

### Step 1 — check whether the full team is installed

The heavy lifting is done by sub-agents (`code-scan-coordinator` + per-language experts) that ship alongside this skill but install separately.

```bash
test -f .claude/agents/code-scan-coordinator.md && echo installed || echo missing
test -f ~/.claude/agents/code-scan-coordinator.md && echo installed-global || echo missing-global
```

### Step 2a — if the coordinator is installed

Invoke it via the `Agent` tool with `subagent_type: code-scan-coordinator`. Pass the user's scope as the prompt:

- Empty scope → scan the whole repo (coordinator respects `.gitignore` and skips `node_modules`, `vendor`, `dist`, `build`, `.venv`, `venv`, `target`, `__pycache__`, `.next`, `.nuxt`).
- One or more paths → pass them verbatim; the coordinator validates them and stops with a clear error if any are missing.

The coordinator handles language detection, parallel expert dispatch, report assembly, and write-verification. It prints a one-line summary when done and writes `findings.md` at the repo root.

### Step 2b — if the coordinator is NOT installed

Tell the user, verbatim:

> The scan-code team isn't installed in this repo yet. Install with one of:
>
> ```bash
> # Project install (recommended)
> npx @rgadda/code-performance-agent install
>
> # Global install (available in every repo)
> npx @rgadda/code-performance-agent install --global
> ```
>
> Then re-run the audit.

Do not attempt to run the audit yourself inline — the quality of the report depends on the language-expert prompts, which live in the sub-agent definitions.

## Output format (for reference when discussing findings)

Every finding follows this shape:

```
### [<dimension>] <title> — <file>:<line>
- Evidence: what was seen in the code
- Why it matters: concrete failure mode, not "best practice"
- Fix: concrete action
- Effort: ~N min
- Confidence: low|medium|high
- How to verify: required for perf findings; optional elsewhere
```

Dimension tags are `[perf]`, `[security]`, `[quality]`, `[correctness]`. Users can grep a category out:

```bash
grep -A6 '^### \[security\]' findings.md
```

## Tier rubric

| Tier | Effort | Risk | Example |
|---|---|---|---|
| 1 Quick win | <30 min | Low, mechanical | string concat in hot loop, missing `defer rows.Close()`, log-and-swallow |
| 2 Medium | 1–4 hrs | Spans a few files | N+1 needing a dataloader, blocking I/O → async, adding an index |
| 3 Hard bottleneck | Days+ | Cross-cutting, structural | single-threaded pipeline, auth boundary in wrong layer, data model forcing full scans |

## Non-goals

- Does not run benchmarks (recommends how; the per-language kit at the end of the report shows exactly what to run)
- Does not open PRs or auto-fix
- Does not perform cross-file dataflow / taint analysis
- Does not integrate with CI — human-invoked only in v1
