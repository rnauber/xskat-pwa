# XSkat PWA — Classic Skat

A faithful, installable browser port of **XSkat** by Gunter Gerhardt, based on
[`rnauber/xskat-android`](https://github.com/rnauber/xskat-android) (XSkat Android 1.7).
Play single-player Skat against **Androido** and **Androida** with the original
rules, bidding ladder, computer-player logic, list, statistics, log and replay —
offline, in the browser, with a slightly modernized take on the classic card table.

> Modified for the web as **XSkat PWA 1.7.1** by **Dr. Richard Nauber** with the
> **omp harness / DeepSeek V4.1 Flash** on **2026-12-25**. Not affiliated with the
> original author. See [License & attribution](#license--attribution).

---

## Quick start

Requires [Bun](https://bun.sh) (tested with 1.4.x) and a modern browser.

```bash
bun install
bun run dev        # http://localhost:4173
bun test           # 35 engine tests, 7,119 assertions
bun run build      # type-check + production build in ./dist
bun run preview    # production PWA preview on http://localhost:4174
```

The production build is a fully static site in `dist/` (about **150 KB JS**,
**51 KB CSS**; no runtime dependencies, no external fonts or network calls). Serve
it from any HTTPS host or from `localhost` so the service worker and install prompt
are available. Opening `dist/index.html` via `file://` works for basic play but
does not register the offline service worker.

### Install as an app

Open the production preview in Chromium/Chrome/Edge and use the install icon in the
address bar, the **Install** strip, or **Menu → Install app**. On iOS/iPadOS use
**Share → Add to Home Screen**. The manifest, 192/512 icons, maskable icon, Apple
touch icon, standalone display mode and offline service worker are included.

---

## What is included

Everything visible and reachable in XSkat Android 1.7 is ported; the layout and
visual language are refreshed while keeping the original card-table character
(light stone table, dark app bar, cream bordered playing cards, suit-coloured
ink, two computer opponents at the corners, Skat at the top, trick in the middle,
your hand at the bottom).

### Gameplay

- **Auction** — the complete XSkat bidding ladder (18 … 264, sentinel 999),
  speaker/listener roles, pass/accept/say logic, overbid handling and the original
  AI maximum-bid evaluation (`calc_rw`, including `testnull` and playing-strength
  downgrades).
- **Declarer flow** — Hand or pick up Skat, put down two cards (with live Skat
  preview and **Back to Skat** undo), declare Diamonds/Hearts/Spades/Clubs, Grand
  or Null with Hand, Schneider, Schwarz and Ouvert where legal. Hand-only
  announcement restrictions and Null overbid limits are enforced with the original
  XSkat error messages.
- **Card play** — follow-suit legality (trumps count as one suit), trick winner by
  trump/led-suit rank, Null order (`A K Q J 10 9 8 7`), Skat points for the soloist,
  Schneider (≥ 90), Schwarz (all tricks), Hand/Ouvert levels, mit/ohne Spitzen,
  overbid re-evaluation, win/loss doubling and Kontra/Re doubling.
- **Computer players** — the play heuristics of XSkat are ported to TypeScript:
  suit/Grand declarer and defender strategies (`m_bsp`, `m_bns`, card counting,
  taking, feeding, throwing, ruffing, leading trumps/side aces, Spitze handling),
  Null declarer/defender play, Ramsch avoidance and the original 32-bit PRNG for
  AI urges and shuffling.
- **Kontra & Re** — AI acceptance thresholds (`tr_voll`), human prompts for Kontra
  and Re, informational Kontra & Re (Konre) summaries, 1×/2×/4× game value.
- **Ramsch** — off / after all pass / always; optional **Schieberamsch** where each
  player in turn may pick up the Skat and put down two cards (Jacks may not be
  passed on, enforced for human and AI); Skat goes to last-trick winner or Ramsch
  loser; Jungfrau and Durchmarsch detection; AI Schieberamsch decisions and discards.
- **List** — nine-game window with baseline folding, exact XSkat settlement
  (`modsum`: own/opponent/balance columns, ±50/±40 bonuses, W/L counters) and
  clear-list action.
- **Log / protocol** — last completed game with all ten tricks, card miniatures,
  trick leaders/winners, running declarer/opponent points (or three-way Ramsch
  points), optional card sorting, Skat and put-down cards, Hand indicator.
- **Replay** — deal the same cards again from Androido, yourself or Androida,
  with XSkat's hand rotation and dealer rule.
- **Statistics** — distribution of reached points per player with fine (0–120),
  10-point and 5-range views, plus game statistics by game type, player filter and
  win/loss counts with the original Colour-coded cells.
- **Options** — playing strength (`--`, `-`, `0`, `+`, `++`), animation speed,
  English/German, Tournament/French/German decks, card letter sets (`B,D,K`,
  `J,Q,K`, `U,O,K`), sequential/alternating sorting, Ramsch mode, Kontra mode
  (off/on/from 18), Schieberamsch, Skat destination, hints, and take-trick delay
  (tap or 0.0–1.0 s).
- **Table tools** — Last trick, Sort for Null / Sort normally, hints during card
  play and discard, keyboard shortcuts, automatic trick collection timer.
- **Autosave** — every engine action and option change is persisted to
  `localStorage`; reload or relaunch resumes mid-auction, mid-discard, mid-trick,
  result or replay selection. List, baseline, statistics and options survive
  “New game”; list/statistics have separate delete confirmations.

### PWA

- Web app manifest with standalone display, shortcuts, theme/background colours.
- Installable icons (SVG source + 192/512/maskable PNG + Apple touch icon).
- Generated service worker precaching the complete production bundle (HTML, JS,
  CSS, icons, manifest, card back), cache-first for assets and network-first with
  cached `index.html` fallback for navigations. A cold reload works fully offline.
- Install prompt handling (`beforeinstallprompt`), standalone detection, update
  notice with “Reload” (activates the waiting worker and reloads), offline/online
  toasts and top-bar offline indicator.
- No external requests, fonts, analytics or telemetry.

---

## Controls

| Action | Input |
|---|---|
| Play a card / select a discard | Tap or click the card, or press **1–9 / 0** for the corresponding hand card |
| Collect a finished trick | Tap the table, click **Tap the table…**, or press **Space** |
| Close an overlay / cancel a confirm | **Esc**, the close button, or click the backdrop |
| Menu, List, Statistics, Options | Top bar buttons |

Illegal cards are dimmed and disabled on your turn so follow-suit is always clear;
with hints enabled, XSkat’s suggested card gets a gold ring and a hint chip.

---

## Parity notes and deliberate differences

Porting target: **XSkat Android 1.7** (`rnauber/xskat-android`, `XSkat.java`,
8,455 lines) and its `Translations.java`, layouts, assets and README. The Android
app is itself a copy of Gunter Gerhardt’s C original; the TypeScript engine mirrors
the Android data model (`cards[32]`, `trumpf`, `reizp`, `saho`, `spieler`, trick flags,
protocol records, list baseline) and keeps the method
names in comments for traceability.

Deliberate fixes/decisions where the Android 1.7 source has bugs or dead features:

1. **Grand Spitze top card** — Android 1.7’s `Spitze` checks use literal `BUBE`
   (card 4, the Diamond Jack) for Grand, while `higher()` ranks the Club Jack
   highest. The PWA uses the actual top trump (`♣J`) for Grand in sorting,
   declaration, play and scoring. (Spitze is not exposed in the UI in either
   build; see below.)
2. **Statistics win/loss for overbid games** — Android counts a suit/Grand game as
   statistically “won” whenever the declarer took more than 60 points, even if the
   game was lost by overbidding. The PWA counts the actual `spgew` outcome.
3. **Ramsch statistics row** — Android blanks the non-Normal columns and Total for
   Ramsch; the PWA shows Totals consistently (Ramsch still only fills the Normal
   column because its game-type bucket is Normal).
4. **Statistics deletion** persists immediately instead of waiting for the next
   pause/finish.
5. **Unreachable/hidden legacy features are not exposed**: Bock series, Grandhand
   rounds, Klopfen, Revolution declaration, Spitze declaration, old rules and
   `alist` column switching are stubs or unwired in Android 1.7 (`nextgame`,
   `check_bockevents`, `di_weiter`, `di_dicht` are empty; Spitze/Revolution buttons
   are hidden; `dialogklopfen` even points to missing callbacks). They are omitted
   rather than invented. `role`-level primitives such as the 999 sentinel remain.
6. **Pass-out without Ramsch** records XSkat’s zero-value list entry and shows a
   “Next deal” panel. With Ramsch set to after-pass/always it enters Ramsch or
   Schieberamsch as configured.
7. **No Schenken/concede** (not reachable from Android 1.7’s UI); its scoring hook
   remains zero/none.
8. **Deck names/face letters**: switching to French/German applies the same
   defaults as XSkat (French → alternating sort and J/Q/K or B/D/K by language;
   German → `U,O,K` and sequential sort); all three letter sets can still be
   chosen independently.
9. **RNG**: the 32-bit PRNG, shuffle swaps and AI-urge call order are ported
   exactly. The seed is `Date.now()` as on Android, so a new session deals a fresh
   random layout; replay reproduces the saved layout.
10. **UI language default** follows the browser locale (`de` → German, otherwise
    English) on first launch; it can be changed at any time.

The Android project’s undocumented quirks that affect normal play (auction
transition order, Null always valued at 35 for AI bidding, `testnull` overwrite,
AI discard predicates, Schieberamsch push/take thresholds, Ramsch tie handling,
replay rotation and dealer step) are ported as-is and covered by tests.

### Known limitations

- Single-player only, exactly like XSkat Android 1.7 (no network multiplayer).
- No audio; the original has none either.
- iOS Safari installs via “Add to Home Screen”; update prompts are Chromium-first.
- The service worker requires a secure context (`https://` or localhost).

---

## Project layout

```
index.html                 HTML shell, manifest + meta tags
public/
  manifest.webmanifest     PWA manifest
  favicon.svg, apple-touch-icon.png, icons/ (svg + 192/512/maskable png)
src/
  main.ts                  entry point
  app.ts                   UI rendering, actions, autosave, overlays, PWA hooks
  i18n.ts                  EN/DE strings and game/suit/contract naming
  styles.css               responsive classic-modern card table + overlays
  assets/card-back.svg     castle card back (modernized from XSkat’s bgr asset)
  ui/cards.ts              card/suit SVG rendering for all deck styles
  engine/
    constants.ts           ladder, values, ranks, trumps, options, phases
    cards.ts               card encoding, higher/lower, top trump
    rng.ts                 XSkat 32-bit PRNG
    types.ts               serializable EngineState, Prompt, Protocol types
    factory.ts             fresh state factory
    engine.ts              state machine: deal, auction, declaration, Kontra,
                           play, tricks, Ramsch/Schieberamsch, list/stats glue
    scoring.ts             calc_result, ramsch_result, modsum, list view, stats
    ai-declare.ts          calc_rw, testnull, testhand, testgrand, calc_drueck
    ai-play.ts             calc_poss, make_best + suit/Grand/Null/Ramsch play AI
    ai-schieber.ts         comp_sramsch (Schieberamsch AI)
tests/engine.test.ts       35 Bun tests / 7,119 assertions
vite.config.ts             Vite config + offline service-worker generator
```

The engine is DOM-free (pure mutable TypeScript state + exported action
functions), which is what makes the full-game simulation tests and deterministic
crafted states possible.

---

## Testing and verification

```bash
bun test
bun run build
```

The test suite covers:

- card encoding, trump/Null ordering and points;
- Null, suit/Grand, overbid, Schneider/Schwarz, Spitze, Kontra/Re scoring
  vectors (including wrong-doubling guards and integer overbid re-evaluation);
- Ramsch single loser, two-way tie, Jungfrau, Durchmarsch and Skat-to-loser;
- XSkat `modsum` settlement, Ramsch charging, 9-entry list folding, W/L counters;
- deterministic pass-out, auction assignment, declarer validation and Hand-only
  restrictions, Null overbid rejection;
- `returnToDiscard` hand/Skat/selection round-trip and Skat privacy;
- replay rotation/dealer for all three sources;
- Schieberamsch three-offer log, human pickup and Jack rejection, AI offer logic;
- Kontra/Re/Konre prompts (random and crafted states) and 1×/2×/4× parity;
- 180+ complete simulated rounds across seeds and option combinations with
  120-point conservation, non-negative statistics, replay-safe state, etc.

Manual browser smoke during development verified the production preview in
Chromium at desktop (1280×900, 1100×820, 1706×960) and mobile (390×844) sizes:
welcome, auction, AI and human declarations, discard select/undo, Null scoring,
Ramsch + Schieberamsch pickup and Jack rule, result modal, log, list, points and
game statistics, options/language/deck switching, replay, menu, About, Kontra/Re
and Konre modals, hints, responsive bottom sheets, service-worker-controlled
reload, cold offline navigation from cache, and installability
(`beforeinstallprompt`).

---

## License & attribution

Original work and license:

> **XSkat, Copyright (C) 2014 Gunter Gerhardt**
> <http://www.xskat.de/android.html>
>
> This program is free software; you can redistribute it freely.
> Use it at your own risk; there is NO WARRANTY.
>
> Redistribution of modified versions is permitted provided that the following
> conditions are met:
> 1. All copyright & permission notices are preserved.
> 2. a) Only changes required for packaging or porting are made, **or**
>    b) It is clearly stated who last changed the program. The program is renamed
>       or the version number is of the form `x.y.z`, where `x.y` is the version of
>       the original program and `z` is an arbitrary suffix.

This port satisfies condition 1 (license text preserved verbatim in
[`LICENSE`](LICENSE) and shown in **About XSkat**) and condition 2b:

- **Changed by:** Dr. Richard Nauber, with the **omp** coding harness and model
  **DeepSeek V4.1 Flash**, on **2026-12-25**.
- **Renamed:** **XSkat PWA** (original `XSkat`).
- **Version:** **1.7.1** — original version `1.7` (XSkat Android 1.7) plus suffix `.1`.
- **Based on:** [`rnauber/xskat-android`](https://github.com/rnauber/xskat-android)
  (Android packaging of Gunter Gerhardt’s XSkat) — its `XSkat.java`,
  `Translations.java`, layouts, README and assets were used as the reference and
  porting source. The original Android application, project name and trademarks
  belong to their respective authors.
- **Source consulted online:** <http://www.xskat.de/android.html> (original app
  page) and <https://github.com/rnauber/xskat-android>.

Artwork in this repository is original SVG generated for the PWA (app icon,
castle card back, suit symbols), inspired by the visual style of XSkat’s classic
cards; no external fonts or third-party images are bundled.
