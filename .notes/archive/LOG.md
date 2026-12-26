# Wanla — Archive Log (Append-Only)

> Public Wanla-only milestone and Keep/Revert experiment log. Zero personal/private/cross-room data.

## Keep / Revert Experiment Log

| Date | Branch / Scope | Round | Commit | Primary Metric | Regression Gate | Verdict | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-25 | `feat/more-spots-12x` (`v138`) | R0 | `8d55667` | +206 curated spots (6 JP + 6 CN), JP Wikidata POIs wired | Blind review found Fukuoka coord gaps, defunct/dup/ward JP POIs, copy fixes | FAIL -> fix | Initial pass flagged issues in Tier 1 review |
| 2026-12-25 | `feat/more-spots-12x` (`v138`) | R1 | `13c774e` -> `f19a894` | 11/11 missing coords filled, `poi-extra.js` 3,993 POIs / 311,407 B, `data/defunct-jp.json` (51 entries), Fukuoka WGS-84 fix (`search.js`/`nearby.js`) | Tier 1 **2/2 PASS** + High Court **2/2 PASS** + CI `Check` (`51769763582`) | KEEP (merged PR #3) | Merged to `main` (`f19a894`); not tested on real iPhone/Android yet |
| 2026-12-25 | `feat/agy-harness` | R1 | `86d30c2` -> `c92b7b4` | `AGENTS.md`, `.notes/` 2-tier notes, 3 lifecycle hooks (95/95 tests) | Tier 1 **PASS** + High Court **2/2 PASS** + CI `Check` (`51769769579`) | KEEP (merged PR #4) | Merged to `main` (`c92b7b4`); Phase 3 OFF |

## Milestones (2026-12-23..25)

- **2026-12-24 · `v131`** (`5d53967`): fixed flight-day routing, flights tracking trip start date, image reading flow, helper banner, and map label overlaps.
- **2026-12-24 · `v132`** (`3219b13`): shipped compact mobile timeline UI (`html.ui-tl`) + flight-day/map fixes with `sw.js` `CACHE` bump.
- **2026-12-24 · `v133`** (`a8e3397`, `a2ad9a3`, `352caa8`): opt-in auto check-in when arriving + stopped applying China GCJ-02 shift to Thailand coordinates; merged to `main`.
- **2026-12-24 · CI** (`a9ca930`): switched iOS workflow runner to `macos-15`.
- **2026-12-24 · `v134`** (`de6bce0`): fixed off-screen pins, background/typing auto-check, overnight sessions, airport travel time, and Chengdu trending coordinates.
- **2026-12-24 · `v135`** (`732285a`): day deletion preserves ticket date, deduplicated trip helper additions, short links preserved, flight-day map, hotel Chinese name field, map focus button, calendar jump, dark-mode pinyin, and 20 trending coordinates.
- **2026-12-24 · `v136`** (`bfd222a`, `55557a1`): hotel booking parser fixes, narrow-screen city/year truncation fix, simplified map fallback + retry, northern Thailand coordinate fix, 15 trending coordinates, flight-day chip alignment, and English modal/hotel translations.
- **2026-12-25 · `v137`** (`54bb1cf`, `68a75ef`, `2db6e8c`): added 1,575 deduplicated CN POIs via `poi-extra.js` (from Wikidata + OpenStreetMap pipeline via `.github/workflows/places.yml`); merged to `main`.
- **2026-12-25 · `v138` (PR #3)** (`8d55667` -> `13c774e`, merged `f19a894`): +206 curated spots (6 JP + 6 CN), JP Wikidata POIs wired (`poi-extra.js` 3,993 POIs / 311,407 B), `data/defunct-jp.json` (51 entries), Fukuoka WGS-84 fix; Tier 1 + High Court 2/2 PASS; merged to `main`.
- **2026-12-25 · `feat/agy-harness` (PR #4)** (`23d9a21` -> `86d30c2`, merged `c92b7b4`): added `AGENTS.md`, `.notes/ACTIVE.md`, `.notes/archive/LOG.md`, and `.agents/hooks.json` with 3 lifecycle hooks (`load-active-notes.mjs`, `context-150k-guard.mjs`, `safety-guard.mjs`); merged to `main`.
