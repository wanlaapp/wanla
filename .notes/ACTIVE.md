# Wanla — Active Notes

> Shared 2-tier state board for Antigravity & Claude Code (`wanlaapp/wanla` PUBLIC repo — Wanla-only, zero private/personal data).
> **Hard cap**: keep `<= 150` lines / `8,000` bytes (move completed history to `.notes/archive/LOG.md`).
> **Phase 3 (Headless Factory)**: **OFF** (disabled; never run autonomous headless edits to `main`, Auth/RLS, or Security).

- **Updated**: `2026-12-25`
- **`main`**: `2db6e8c` (`v137` — CN POIs 1,575 added via `poi-extra.js`)

## Active Feature Branches (NOT merged to `main` — pending owner approval)

- **`feat/more-spots-12x`** (`13c774e`, `v138`)
  - +206 curated spots (6 JP + 6 CN), 11/11 missing coords filled
  - JP Wikidata POIs wired (`poi-extra.js` total 3,993 POIs / 311,407 B)
  - `data/defunct-jp.json` (51 entries)
  - Fukuoka WGS-84 fix complete (`search.js` / `nearby.js`)
  - Tier 1 Blind Court: **2/2 PASS**
  - Status: awaiting owner approval to merge; **not tested on real iPhone/Android yet**

- **`feat/agy-harness`** (current harness branch)
  - Adds `AGENTS.md`, `.notes/ACTIVE.md`, `.notes/archive/LOG.md`, `.agents/hooks.json` + 3 hooks (`load-active-notes.mjs`, `context-150k-guard.mjs`, `safety-guard.mjs`)
  - Docs/harness only — no `sw.js` `CACHE` bump needed

- **PR #1 — `feat/gemini-edge-worker`** (`OPEN`, `v132`/`v133`)
  - Protected files (do not touch on unrelated branches): `lang-en-1.js`, `lang-en-6.js`, `lang-en-extra.js`, `members.js`, `privacy*.html`, `rsv-ai.js`, `supabase/*`

## Known Deferred Items

- `config.js`: `japanOn: false` default (Japan toggle off by default)
- No offline `.pmtiles` yet for Osaka, Kyoto, Sapporo, or Fukuoka
- `countries.js:14`: Fukuoka bbox west edge vs `桜井二見ヶ浦` (`far: true` online anchor only)
- Real-device QA still pending on iPhone/Android (browser `375x812` checks only so far)

## Maintenance Rules

- Compact/handoff around **~150k tokens**: update this file, archive finished items to `.notes/archive/LOG.md`, start fresh.
- Always require explicit owner approval before merging to `main` or changing Auth/SQL/RLS/Paywall/Security.
