# Wanla — Active Notes

> Shared 2-tier state board for Antigravity & Claude Code (`wanlaapp/wanla` PUBLIC repo — Wanla-only, zero private/personal data).
> **Hard cap**: keep `<= 150` lines / `8,000` bytes (move completed history to `.notes/archive/LOG.md`).
> **Phase 3 (Headless Factory)**: **OFF** (disabled; never run autonomous headless edits to `main`, Auth/RLS, or Security).

- **Updated**: `2026-12-27`
- **`main`**: `d9e4d41` (`v138` — iOS runner `macos-26-intel`, `scripts/verify.mjs`)
- **Next work**: `docs/antigravity-plan.md` (Antigravity owns all roles; cards T0–T7, start with T0; read section 1 + your card only) · **first: `docs/handoff-antigravity.md`** (Claude -> Antigravity, 2026-12-26)

## Recently Merged to `main` (2026-12-25)

- **PR #3 — `feat/more-spots-12x` (`f19a894`, `v138`)**: +206 curated spots (6 JP + 6 CN), 11/11 missing coords filled, JP Wikidata POIs wired (`poi-extra.js` 3,993 POIs / 311,407 B), `data/defunct-jp.json` (51 entries), Fukuoka WGS-84 fix (`search.js`/`nearby.js`), `sw.js` `cd-trip-v138`; CI `Check` + Tier 1 (2/2) + High Court (2/2) **PASS**; **not tested on real iPhone/Android yet**.
- **PR #4 — `feat/agy-harness` (`c92b7b4`)**: `AGENTS.md`, `.notes/ACTIVE.md`, `.notes/archive/LOG.md`, `.agents/hooks.json` + 3 hooks (95/95 unit tests); CI `Check` + Tier 1 + High Court (2/2) **PASS**.

## Active Feature Branches / Open PRs

- **`data/poi-th`** (`v139`): 459 AI-translated Thai place names (`poi-th.js`), exact-name search ranking, plan doc — awaiting owner approval to merge.
- **`feat/photo-booking-transit`** (`v166`, contains `main` `d9e4d41` + `data/poi-th`): bookings -> daily plan sync, search rewrite, multi-traveller flight card, shared trips (friends see nickname/flight/seat, never booking codes), auto-pin + shared pins (`supabase/place-pins.sql`, NOT run yet) + booking pick-up pins. **Owner handed this branch to Antigravity (2026-12-27); Claude added v165-v166 on owner request.** Next: `docs/handoff-antigravity.md` section 1, open items 1.1 -> `v167`; run `node scripts/pickup-texts.mjs` after any `pinstn.js` change. **Not merged; needs preview deploy, `shared-trips.sql` (owner approval), real-device QA, privacy page text.**
- **PR #1 — `feat/gemini-edge-worker`** (`OPEN`, `v132`/`v133`)
  - Protected files (do not touch on unrelated branches): `lang-en-1.js`, `lang-en-6.js`, `lang-en-extra.js`, `members.js`, `privacy*.html`, `rsv-ai.js`, `supabase/*`
  - Synced with `main` 2026-12-26 (`649d87b`, `v140`); review fixes + mobile CORS added. Owner decisions pending: plan card T5.

## Known Deferred Items

- `config.js`: `japanOn: false` default (Japan toggle off by default)
- No offline `.pmtiles` yet for Osaka, Kyoto, Sapporo, or Fukuoka
- `countries.js:14`: Fukuoka bbox west edge vs `桜井二見ヶ浦` (`far: true` online anchor only)
- Real-device QA still pending on iPhone/Android (browser `375x812` checks only so far)

## Maintenance Rules

- Compact/handoff around **~150k tokens**: update this file, archive finished items to `.notes/archive/LOG.md`, start fresh.
- Always require explicit owner approval before merging to `main` or changing Auth/SQL/RLS/Paywall/Security.
