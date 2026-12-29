# Wanla — Active Notes

> Shared 2-tier state board for Antigravity & Claude Code (`wanlaapp/wanla` PUBLIC repo — Wanla-only, zero private/personal data).
> **Hard cap**: keep `<= 150` lines / `8,000` bytes (move completed history to `.notes/archive/LOG.md`).
> **Phase 3 (Headless Factory)**: **OFF** (disabled; never run autonomous headless edits to `main`, Auth/RLS, or Security).

- **Updated**: `2026-12-29`
- **`main`**: `d9e4d41` (`v138` — iOS runner `macos-26-intel`, `scripts/verify.mjs`)
- **Next work**: `docs/antigravity-plan.md` (Antigravity owns all roles; cards T0–T7, start with T0; read section 1 + your card only) · **first: `docs/handoff-antigravity.md`** (Claude -> Antigravity, 2026-12-26)

## Recently Merged to `main` (2026-12-25)

- **PR #3 — `feat/more-spots-12x` (`f19a894`, `v138`)**: +206 curated spots (6 JP + 6 CN), 11/11 missing coords filled, JP Wikidata POIs wired (`poi-extra.js` 3,993 POIs / 311,407 B), `data/defunct-jp.json` (51 entries), Fukuoka WGS-84 fix (`search.js`/`nearby.js`), `sw.js` `cd-trip-v138`; CI `Check` + Tier 1 (2/2) + High Court (2/2) **PASS**; **not tested on real iPhone/Android yet**.
- **PR #4 — `feat/agy-harness` (`c92b7b4`)**: `AGENTS.md`, `.notes/ACTIVE.md`, `.notes/archive/LOG.md`, `.agents/hooks.json` + 3 hooks (95/95 unit tests); CI `Check` + Tier 1 + High Court (2/2) **PASS**.

## Active Feature Branches / Open PRs

- **`data/poi-th`** (`v139`): 459 AI-translated Thai place names (`poi-th.js`), exact-name search ranking, plan doc — awaiting owner approval to merge.
- **`feat/photo-booking-transit`** (`v170`, contains `main` `d9e4d41` + `data/poi-th`): bookings -> daily plan sync, search rewrite, multi-traveller flight card, shared trips, auto-pin + shared pins + booking pick-up pins. **v170 (Antigravity, 2026-12-29):** resolved all 7 `v169` Final Judge blockers + R1/R3/R4 hardening (rewrote `privacy.html`/`privacy-en.html`/`terms.html`/`supabase/README.md` with Gemini Free Tier, Shared Trips, TikTok caption fetch & OSRM disclosures + Account/Bag tab refs; added Free Tier + best-effort deletion notices + EN parity across all 16 AI upload/send UI surfaces; hardened `ai-worker` PII scrubbing, `businessPhone`, streaming 16KB body cap, plain-object JSON check, `{ amap }` rate-limit + fail-closed `amap_take`, `anonKey` fail-closed, TikTok/uploadUrl guards; added `pg_advisory_xact_lock` in `clip-jobs.sql`/`ai-quota-test.sql` + `st_guard_update` metadata locks + Bangkok TZ & rounding in `place-pins.sql`; fixed `pinshare.js` `ppFlush` race & queue failure break, `autopin.js` crowd consent toggle, `accounts.js` pin cleanup, `shared.js` nickname prompt / `stCrewOut` / `RP_KEEP` rollback / URL-encoding, `style.css` 375px `.sg-row` grid). **Blind review: UI R4 PASS · Code R2 PASS · Final Judge PASS (5/5 gates exit 0). Pending owner `"ใช่"` for Supabase SQL (`clip-jobs.sql`, `shared-trips.sql`, `place-pins.sql`), `ai-worker` redeploy, `main` merge, and closing PR #1.**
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
