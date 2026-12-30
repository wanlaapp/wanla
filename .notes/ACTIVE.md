# Wanla — Active Notes

> Shared 2-tier state board for Antigravity & Claude Code (`wanlaapp/wanla` PUBLIC repo — Wanla-only, zero private/personal data).
> **Hard cap**: keep `<= 150` lines / `8,000` bytes (move completed history to `.notes/archive/LOG.md`).
> **Phase 3 (Headless Factory)**: **OFF** (disabled; never run autonomous headless edits to `main`, Auth/RLS, or Security).

- **Updated**: `2026-12-30`
- **`main`**: `986f615` (`v171` — live on GitHub Pages `https://wanlaapp.github.io/wanla/`, `pages build and deployment` `52690702483` **success**; `Check` `52690703905`, `Android APK` `52690703947`, `iOS IPA` `52690703869` running; Cloud Run preview `wanla-preview-00016-wdh` synced to `v171`)
- **Next work**: Real-device QA on iPhone/Android (Shared Trips full-share + v170 booking/insurance rescue migration, viewer read-only mode, EN mode, offline maps) per `docs/antigravity-plan.md` §6

## Recently Merged to `main`

- **`feat/share-hotels-bookings` (`8f5975a` + `986f615`, `v171`, 2026-12-30)**: full default sharing across shared trips (`v: 2`, all 5 categories ON: `rsv`, `ins`, `expenses`, `notes`, `emg`) with auto-upgrade from legacy `v: 0` when owner syncs, `legacyRemote` share-flag/hotel/`rsv`/`ins` protection, 880 KB UTF-8 `stTrimPayload` (`photoTrim: 1`), strict `stRsvClean`/`stInsClean`/`stDateOK`/`rsvTelHref` validation, updated save-time & privacy disclosures, stay/booking summary & card UI (`.ho-mini`, `hotelCardInfoHTML`, `tripStaySummaryHTML`, 1-tap copy, Call, Show Driver), strict viewer read-only enforcement across Days/Notes/RSV/Flights/Sheets/Trips, v126 semantic CSS vars (`--accent-on`, `--ok-*`, `--bad-*`, `--pv-*`), plus `v170`→`v171` booking/insurance rescue migration (`cd-rsv-mig-v1`/`cd-ins-mig-v1` + guest-key recovery + `cloudMix` null guard + import hydration). **Blind review:** Code PASS · UI PASS · Final Judge APPROVE. **CI:** `feat/share-hotels-bookings` `Check` (`52690065359`) **success**; `main` Pages (`52690702483`) **success** (`sw.js` verified `cd-trip-v171`).
- **`feat/photo-booking-transit` (`8374224`, `v170`, 2026-12-29)**: bookings -> daily plan sync, search rewrite, multi-traveller flight card, shared trips, auto-pin + shared pins + booking pick-up pins, plus all `v170` fixes (Gemini Free Tier + best-effort deletion notices + EN parity across all 16 AI upload/send surfaces, rewritten `privacy*.html`/`terms.html`/`credits*.html`/`supabase/README.md`, hardened `ai-worker` PII scrubbing + streaming 16KB body cap + fail-closed `amap_take`, SQL advisory locks + `st_guard_update` metadata locks + Bangkok TZ/rounding, `pinshare.js` race fix, `autopin.js` consent toggle, `accounts.js` pin cleanup, `shared.js` nickname prompt / `stCrewOut` / `RP_KEEP` rollback / URL-encoding, `style.css` 375px `.sg-row` grid). **Blind review:** Code R2 PASS · UI R4 PASS · Final Judge PASS (5/5 gates exit 0). **CI on `main`:** `Check` (`52511275044`), Pages (`52511261960`), `Android APK` (`52511275029`), `iOS IPA` (`52511275009`) **success**. **Supabase (`fosyqwfzhyuigbxkpsaw`):** `clip-jobs.sql` (prod quotas restored + `amap_take`), `shared-trips.sql`, `place-pins.sql` applied; `ai-worker` deployed **v6** (`ACTIVE`, `verify_jwt: false`, CORS + `401` smoke-tested).
- **PR #3 — `feat/more-spots-12x` (`f19a894`, `v138`, 2026-12-25)**: +206 curated spots (6 JP + 6 CN), 11/11 missing coords filled, JP Wikidata POIs wired (`poi-extra.js` 3,993 POIs / 311,407 B), `data/defunct-jp.json` (51 entries), Fukuoka WGS-84 fix (`search.js`/`nearby.js`), `sw.js` `cd-trip-v138`.
- **PR #4 — `feat/agy-harness` (`c92b7b4`, 2026-12-25)**: `AGENTS.md`, `.notes/ACTIVE.md`, `.notes/archive/LOG.md`, `.agents/hooks.json` + 3 hooks (95/95 unit tests).

## Active Feature Branches / Closed PRs

- **`data/poi-th`** (`v139`): already included inside `main` (`8374224`).
- **PR #1 — `feat/gemini-edge-worker`** (`CLOSED` 2026-12-29 as superseded): Gemini `ai-worker` and Free Tier disclosures were upgraded and merged via `v170` (`8374224`).

## Known Deferred Items

- `config.js`: `japanOn: false` default (Japan toggle off by default)
- No offline `.pmtiles` yet for Osaka, Kyoto, Sapporo, or Fukuoka
- `countries.js:14`: Fukuoka bbox west edge vs `桜井二見ヶ浦` (`far: true` online anchor only)
- Real-device QA still pending on iPhone/Android (browser `375x812` checks only so far)

## Maintenance Rules

- Compact/handoff around **~150k tokens**: update this file, archive finished items to `.notes/archive/LOG.md`, start fresh.
- Always require explicit owner approval before merging to `main` or changing Auth/SQL/RLS/Paywall/Security.
