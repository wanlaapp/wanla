# Wanla (`wanlaapp/wanla`) — Antigravity Workspace Rules

Read `CLAUDE.md` first (primary app rules, pipeline, design system, Thai UI, `sw.js` CACHE bump, and no-self-review rules).
Active workspace state lives in `.notes/ACTIVE.md` (loaded at session start via `.agents/hooks.json`).
Completed history and Keep/Revert records live in `.notes/archive/LOG.md` (append-only).

## 4-Role Workflow & 2-Tier Memory

- **Orchestrator (main session)**: holds the goal, primary metric, regression gate, and stop conditions; dispatches isolated workers and gates merges.
- **Worker x N**: isolated fresh context per task or shard; never collide on shared files; commit only explicit task files on a dedicated branch/worktree.
- **Read-only Blind Review Court (2/2 `PASS`)**: independent UI reviewer + Code reviewer (no numeric scores, no builder self-opinion or rationale passed in). Require **Final Judge** before merging to `main` or touching Auth, SQL, RLS, Paywall, or Security.
- **2-Tier Memory**:
  - `.notes/ACTIVE.md` — active state shared by Antigravity & Claude Code (hard cap `<= 150` lines / `8,000` bytes; move completed history to `.notes/archive/LOG.md`).
  - `.notes/archive/LOG.md` — append-only archive of completed milestones and Keep/Revert experiment rows.

## Context Compact & Handoff (~150k Tokens)

- Do **not** drag a single session out to ~400k tokens.
- Around **~150k tokens** (enforced as a warning by `.agents/hooks/context-150k-guard.mjs`):
  1. Flush current branch status, pending reviews, and open blockers to `.notes/ACTIVE.md` (`<= 150` lines).
  2. Move finished history and experiment rows to `.notes/archive/LOG.md`.
  3. Summarize handoff notes and compact or start a fresh session before the next task.

## Keep / Revert Improvement Loop

Define all four BEFORE editing:
- Goal + **primary metric**
- **Regression gate**: `node scripts/check-*.mjs`, `node scripts/build-www.mjs`, `node scripts/smoke.mjs`, and `375x812` mobile viewport (light + dark)
- **Max rounds**: default **3**, hard cap **5**
- 1 round = 1 atomic commit

Decision rule:
- **KEEP** only when the primary metric improves AND the regression gate passes with `0 FAIL`.
- **REVERT** immediately otherwise.
- **Stop** when the goal is met, max rounds is reached, or after **2 consecutive reverts**.

## Phase 3 (Headless Factory)

- **DISABLED** (not implemented). Never run autonomous headless edits against `main`, Auth/RLS, or Security.

## Safety, Privacy & Guardrail Limits

- `.agents/hooks.json` pattern matching is a **guardrail only, NOT a full security sandbox**. High-risk actions (`main` merges/pushes, Auth/RLS, Security, deletions, external publishes) always require explicit owner confirmation.
- **PUBLIC repo privacy**: zero personal trips, emails, account names, tokens, secrets, Drive IDs, or private/cross-room data anywhere in code, notes, or commits.
- **Git hygiene**: never run `git add -A`, `git add .`, or `git commit -a`; commit explicit files only (`git commit -m "..." -- <files>`). Never push directly to `main` (GitHub Pages deploys `main` immediately).
- **Protected PR #1 files**: do not touch PR #1 (`feat/gemini-edge-worker`) files unless assigned to that branch.
- **Coordinates**: China uses **GCJ-02** directly (do not convert to WGS-84). Japan and other countries use **WGS-84**.
