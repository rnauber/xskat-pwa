# XSkat PWA 1.7.3 — X11 Edition

**Live version:** [https://nauber.dev/xskat-pwa/](https://nauber.dev/xskat-pwa/)

A faithful, installable browser port of **XSkat** by Gunter Gerhardt — same Skat
rules, bidding ladder, computer players, list, statistics, log and replay —
styled after the **original X11 program** (XSkat 4.0) and based on
[`rnauber/xskat-android`](https://github.com/rnauber/xskat-android) for the rules/AI
port.

> **Card & language polish (1.7.3):** redesigned readable card faces — warm ivory
> double-framed shells, suit-coloured German corner cartouches, crisp vector
> French court illustrations redrawn from the X11 figures, balanced pip layouts
> and a deepened four-colour palette. Added a direct **DE / EN** language switch
> in the top bar, welcome dialog and menu (German auto-detection, persisted
> selection, localized title/metadata and complete German UI). Fixed the Skat
> put-down flow to swap cards immediately (the selected hand card enters the
> highlighted Skat slot and that Skat card is picked up into the hand), and made
> the options dialog layout-stable while selecting settings.

> **X11 Edition rework (1.7.2):** flat `#cccccc` grey table, Motif 3D bevels,
> the original X11 `9x15` / `10x20` bitmap typefaces in a larger, more readable
> hierarchy, red player marks, castle card back, unified Skat/trick stage,
> `Rearhand`/`Forehand` seats, and a German **Altenburger-style** deck by Gunter
> Gerhardt (free CC BY-SA 3.0) as the default hand. Usability features —
> responsive phone layout with a two-row full-face hand, touch-sized buttons,
> hints, clear error messages, keyboard play, dialogs, PWA install and offline
> mode — are retained.

> Modified for the web as **XSkat PWA** by **Dr. Richard Nauber** with the
> **omp harness / DeepSeek V4.1 Flash** on **2026-12-25**. Not affiliated with the
> original author or ASS Altenburger. See [License & attribution](#license--attribution)
> and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

---

## Quick start

Requires [Bun](https://bun.sh) (tested with 1.4.x) and a modern browser.

```bash
bun install
bun run dev        # http://localhost:4173
bun test           # 39 engine tests, 7,169 assertions
bun run build      # type-check + production build in ./dist
bun run preview    # production PWA preview on http://localhost:4174
```

The production build is a static site in `dist/` (no runtime dependencies, no
external fonts/CDNs/network calls). Serve it over HTTPS or `localhost` for service
worker/install support. `file://` opening works for basic play but has no offline
worker.

### Install as an app

Open the production preview in Chromium/Chrome/Edge and use the address-bar
install icon, the **Install** strip, or **Menu → Install app**. On iOS/iPadOS use
**Share → Add to Home Screen**. Manifest, 192/512/maskable icons, Apple touch icon,
standalone display and offline service worker are included.

### German version / Sprache

The PWA ships complete **English and German** interfaces:

- First-run language **auto-detection** from `navigator.language` (German browsers
  start in German).
- A permanent **DE / EN** switch in the top bar, plus language selectors in the
  welcome dialog, menu and **Options → Sprache**.
- `?lang=de` or `?lang=en` overrides and persists the language for shared links.
- Switching language updates the whole UI, card aria labels, `document.lang`,
  page title and meta description immediately; the selection is saved with the
  game state. French deck letters default to **B, D, K** in German and **J, Q, K**
  in English while leaving explicit lettering choices available.

---

## X11 look & usability

| Original X11 XSkat | In this PWA |
|---|---|
| Flat `#cccccc` grey workspace, no gradients or rounded panels | Same `#cccccc` background, square corners and 1px black borders |
| Motif 3D buttons (white top/left, dark bottom/right), pink/red focus mark | Rebuilt in CSS; bevel state on press, red focus/pressed mark |
| X11 `misc-fixed` `9x15` / `9x15B` / `10x20` bitmap fonts | Converted glyph-for-glyph to three tiny WOFF2 webfonts (`../scripts/build_x11_fonts.py`) |
| Castle card back and French court figures | Original `back_gif` castle back; French kings, queens and jacks are redrawn as crisp double-ended **vector** illustrations in the X11 colour language, with four-corner indices |
| Four-corner card indices, X11 pip layouts, four-colour palette (`#ffb400`, `#ff0000`, `#00b400`, `#000000`) | Redrawn crisply in `src/ui/cards.ts`; balanced pip layouts and a deepened, high-contrast suit palette; French 2-colour and 4-colour variants |
| `Rearhand` / `Forehand` (DE `Hinterhand` / `Vorhand`), plain scoring text, bid boxes | Same labels/wording, name + score/card metadata kept in plain fixed type |
| Skat sits in the centre, then is replaced by the trick (cards by seat, touching) | One unified stage: Skat or three-card trick strip; Skat hidden during play |
| Red marker colour for the active player | Red corner brackets on the active opponent’s card back and red outline on selected/hinted cards |
| Centred Motif dialogs (menu, hand/skat, declaration, result, replay, options) | All overlays restyled as grey 3D-bevel dialogs; menu mirrors X11 sections and wording |
| Original X11 German cards were ASS Altenburger images used with permission | Free **Gunter Gerhardt German Skat deck** (CC BY-SA 3.0), Altenburger-style; original ASS Altenburger artwork is copyrighted and not included |

**Readability pass (web port, 1.7.3):** cards use a warm ivory double-framed shell
with a crisp dark outline, a suit-coloured German corner cartouche (rank + refined
suit glyph, also covering the source deck’s small corner token) and a squared
high-contrast inner rule on French cards. French courts are layered vector figures
(`fc-court-svg`: crown/tiara/cap, face, robe, ermine/rose/halberd, chest emblem,
mirrored bottom half) with corner indices on all four corners; pips sit in balanced
columns clear of the larger indices. The table uses the 20 px X11 large face for
the contract line, seat roles, table talk, bid/action buttons and top bar; cards
scale with the window (hand up to 112 px wide, opponent backs 122 px, stage 136 px).
The German PNG artwork itself is unchanged; the outer border crop and cartouche
are CSS/HTML. On phones ≤ 720 px the hand switches to **two rows of five full-face
cards** instead of overlapping cards, with the same 20 px X11 large buttons and
labels; compact short-screen rules keep the complete table, controls and ten-card
hand inside 390×844 with the install strip visible and inside 360×740 with the
strip dismissed. Portrait tablets (721–900 px wide, ≥ 850 px tall, e.g. 768×1024)
also use the two-row hand and scale the table cards up.

**Kept usability improvements:** responsive phone layout with 44+ px primary
touch targets, clearly dimmed illegal cards, red hint highlight + hint line,
`Back to Skat` undo, confirmation dialogs, readable errors, live scores/contract/
card counts, trick winner + points caption, tap/button collect with optional
auto-collect timer, keyboard shortcuts (`1–9/0`, `Space`, `Esc`), scrollable
dialogs/tables on phones, autosave/resume, PWA install and offline play. Settings
dialogs preserve scroll position and keyboard focus across re-renders; segmented
buttons use uniform bold widths and the take-trick stepper has a fixed value box,
so selecting options no longer shifts or wiggles the dialog.

---

## What is included

### Gameplay

- **Auction** — full XSkat bidding ladder (18 … 264, sentinel 999), speaker/listener
  roles, pass/accept/say logic, overbid handling, original AI maximum-bid evaluation
  (`calc_rw`, `testnull`, strength downgrades). X11-style buttons show the bid value
  / `Yes` / `Pass` (`Passe`).
- **Declarer flow** — Hand or pick up Skat; tapping a hand card swaps it
  immediately with the highlighted Skat slot (the Skat card enters the hand and is
  highlighted; the selected card moves into the Skat, matching XSkat’s
  `hndl_druecken`), with further swaps allowed before **Done**; **Back to Skat**
  undo from the declaration screen, suits/Grand/Null with Hand, Schneider,
  Schwarz, Ouvert where legal; Hand-only restrictions and Null overbid limits
  enforced with the original messages.
- **Card play** — follow-suit legality, trump/led-suit trick winner, Null order
  (`A K Q J 10 9 8 7`), Skat points for the soloist, Schneider (≥ 90), Schwarz,
  Hand/Ouvert, mit/ohne Spitzen, overbid correction, loss doubling and Kontra/Re.
- **Computer players** — XSkat’s suit/Grand, Null and Ramsch play heuristics ported
  to TypeScript, plus the original 32-bit PRNG for shuffles and AI urges.
- **Kontra & Re** — AI acceptance thresholds (`tr_voll`), human Kontra/Re prompts,
  Konre summaries, 1×/2×/4× values.
- **Ramsch / Schieberamsch** — off / after pass / always; each player may pick up
  the Skat and put down two cards (Jacks may not be passed on, enforced for both
  human and AI); Skat to last-trick winner or loser; Jungfrau, Durchmarsch and
  AI Schieberamsch decisions/discards.
- **List** — nine-game window with baseline folding, exact XSkat settlement
  (`modsum`, own/opponent/balance columns, ±50/±40 bonuses, W/L counters), clear-list
  confirmation; retro bordered table.
- **Log / protocol** — ten tricks with running declarer/opponent (or three-way
  Ramsch) points, card miniatures, leaders underlined, winners marked, sort toggle,
  Skat/put-down rows, Hand/Ramsch handling.
- **Replay** — same cards again from Androido, yourself or Androida with XSkat’s
  rotation/dealer rule.
- **Statistics** — reached-points distribution (fine / 10-point / 5-range) and game
  statistics by game type, player filter, W/L counts.
- **Options** — playing strength (`--`…`++`), animation speed, English/German,
  deck (`German · Altenburger style`, `French · 4 colours`, `French · 2 colours`),
  card letters for French decks (`B,D,K` / `J,Q,K` / `U,O,K`), sequential/alternating
  sort, Ramsch mode, Kontra mode, Schieberamsch, Skat destination, hints, take-trick
  delay.
- **Table tools** — Last trick, Sort for Null / Sort normally, hints, keyboard.
- **Autosave** — every engine action and option change persists to `localStorage`;
  reload resumes mid-auction, discard, trick, result or replay selection. List,
  baseline, statistics and options survive “New game”.

### PWA

- Manifest with standalone display, shortcuts, theme/background colours.
- 192/512/maskable PNG icons (X11 castle card back on X11 grey), favicon and Apple touch icon.
- Generated service worker precaching the complete production bundle (HTML, JS,
  CSS, WOFF2 fonts, all 32 German card PNGs, X11 castle card back, icons, manifest),
  cache-first assets + network-first/cached navigation fallback.
- Install prompt, standalone detection, update notice with reload, offline/online
  toasts and an offline notice in the table top line.

---

## Cards, fonts and licences

- **German deck (default):** Gunter Gerhardt’s free German Skat cards, CC BY-SA 3.0,
  sourced from Wikimedia Commons (`German Skat cards (SVG set by Mfrasca)`,
  500 px PNG thumbnails). Traditional German suits, double-ended court figures,
  U/O/K indices — designed by the XSkat author as a freely licensed, traditional
  German/Altenburger-style alternative. The web UI crops the PNG border slightly via
  CSS and overlays suit-coloured HTML/CSS corner cartouches; the PNG files themselves
  are unchanged. See `THIRD_PARTY_NOTICES.md` §2.
- **Why not original Altenburger faces?** XSkat 4.0’s German cards were used with
  permission of Spielkartenfabrik Altenburg GmbH (ASS Altenburger). That Altenburger
  pattern is still copyrighted and cannot be freely redistributed, so it is not
  included. Gunter Gerhardt’s free deck is the closest legitimate alternative and
  is the one shown by default.
- **French 4-colour / French 2-colour decks:** original crisp **vector** court
  illustrations (king, queen, jack; mirrored double-ended) drawn for this PWA in
  the spirit and colour language of XSkat’s X11 court figures, plus crisp SVG pip
  layouts with four-corner indices and a deepened high-contrast palette. No low-res
  X11 court bitmaps are shipped in 1.7.3.
- **Card back:** original X11 castle card (`back_gif` → PNG), XSkat licence.
- **Fonts:** X11 `misc-fixed` `9x15`, `9x15B`, `10x20` (public-domain
  `font-misc-misc`) converted pixel-for-pixel to WOFF2 by
  `scripts/build_x11_fonts.py` (requires `xfonts-base`, `pcf2bdf`, `fonttools`).
- Full provenance, licence notices, share-alike terms and source links:
  [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

---

## Parity notes and deliberate differences

Porting target: XSkat Android 1.7 (`XSkat.java`, 8,455 lines) for rules/AI, plus
original X11 XSkat 4.0 (`skat.c`, `xio.c`, `xdial.c`, `text.c`, `xio.h`, `cards.c`)
for visual design, wording, fonts, castle card back and the German/French card
layouts. French court figures are redrawn vectors in 1.7.3. The TypeScript engine
mirrors the XSkat data model and keeps source method references inline.

1. **Grand Spitze top card** — Android 1.7 checks literal `BUBE` (Diamond Jack) for
   Grand Spitze while `higher()` ranks Club Jack highest; the PWA uses the real top
   trump (`♣J`). Spitze is not exposed in either UI.
2. **Statistics win/loss** — Android counts a suit/Grand game as won whenever the
   declarer took > 60 points, even when lost by overbidding; the PWA records actual
   `spgew`.
3. **Ramsch statistics** — totals shown consistently (Ramsch fills its Normal
   bucket); statistics deletion persists immediately.
4. **Hidden/unwired Android legacy features are not exposed** — Bock, Grandhand
   series, Klopfen, Revolution, Spitze, old rules, `alist` column switching are
   stubs/unwired in Android 1.7 (`nextgame`, `check_bockevents`, `di_weiter`,
   `di_dicht` empty; buttons hidden; `dialogklopfen` callbacks missing). Omitted
   rather than invented. The 999 bid sentinel remains.
5. **Pass-out without Ramsch** records XSkat’s zero-value list entry and shows a
   “Next deal” dialog; with Ramsch after-pass/always it enters Ramsch/Schieberamsch.
6. **No Schenken/concede** (not reachable from Android 1.7 UI); its hook is zero.
7. **Default deck for new installs is now German (Altenburger-style)**; French
   4-colour and 2-colour remain selectable. Card-letter selection applies to French
   decks only because the German cards carry U/O/K in the artwork; the web UI adds
   high-contrast corner cartouches over the German art. French courts are new
   vector illustrations rather than X11 bitmap copies.
8. **RNG** — PRNG, shuffle swaps and AI-urge order ported exactly; seed is
   `Date.now()` as on Android; replay reproduces the saved layout.
9. **X11 vs Android layout** — X11 wording (`Rearhand`/`Forehand`,
   `Hinterhand`/`Vorhand`, spaces before `!`, `Gereizt bis`, `Du bist dran !`) and
   the Motif visual system replace the modern 1.7.1 UI; rules/AI decisions are
   unchanged.
10. **Put-down input** — matches XSkat’s immediate swap (`hndl_druecken`): a tapped
    hand card moves into the highlighted Skat slot and that Skat card is picked up
    into the hand on the spot; both Skat cards must be swapped in before Done is
    enabled, and further swaps can still revise the put-down. The old port’s
    deferred preview selection was removed in 1.7.3.

Normal-play Android quirks (auction transition order, AI Null = 35, `testnull`
overwrite, discard predicates, Schieberamsch push/take thresholds, Ramsch ties,
replay rotation/dealer step) are ported as-is and covered by tests.

### Known limitations

- Single-player only, exactly like XSkat Android 1.7.
- No audio (the original has none).
- True ASS Altenburger cards are copyrighted and not included; the free German
  deck above is an Altenburger-style substitute.
- iOS installs via “Add to Home Screen”; update prompts are Chromium-first.
- Service worker requires HTTPS or localhost.

---

## Project layout

```
index.html                     HTML shell, manifest/meta
public/                        manifest, favicon, icons, apple-touch-icon
src/
  main.ts                      entry point
  app.ts                       rendering, actions, autosave, overlays, PWA hooks
  i18n.ts                      EN/DE copy, X11 wording, deck/suit/contract names
  styles.css                   X11/Motif stylesheet (webfonts + responsive rules)
  assets/
    fonts/x11-*.woff2          converted X11 9x15 / 9x15B / 10x20 fonts
    cards/german/*.png         32 Gunter Gerhardt German cards (CC BY-SA 3.0)
    cards/x11/back.png         X11 castle card back
  ui/cards.ts                  German/French card rendering, vector court figures,
                               pip tables, corner indices
  engine/                      constants, cards, rng, types, factory, engine,
                               scoring, ai-declare, ai-play, ai-schieber
scripts/build_x11_fonts.py     reproducible PCF → WOFF2 font conversion
tests/engine.test.ts           38 Bun tests / 7,165 assertions
vite.config.ts                 Vite + offline service worker generator
THIRD_PARTY_NOTICES.md         asset/font provenance and licences
```

The engine is DOM-free (mutable TypeScript state + exported actions), which is what
enables deterministic crafted states and full-game simulation tests.

---

## Testing and verification

```bash
bun test
bun run build
```

Tests cover: card encoding/order/points; Null, suit/Grand, overbid, Schneider/
Schwarz, Spitze, Kontra/Re scoring; Ramsch loser/tie/Jungfrau/Durchmarsch/Skat
destination; `modsum` settlement, 9-entry folding, W/L counters; deterministic
pass-out, auction assignment, declarer validation/Hand-only/Null overbid;
immediate Skat swap pick-up, alternating slot cursor, putting a picked-up Skat
card back, Schieberamsch Jack rejection and `returnToDiscard` with current Skat;
replay rotation/dealer for all sources; Schieberamsch logs, human pickup, Jack
rejection and AI offers; Kontra/Re/Konre prompts (random and crafted); 300+
simulated rounds with 120-point conservation and option mixes.

Browser smoke on the production preview verified in Chromium: desktop 1440×900,
portrait tablet 768×1024 and phones 390×844 / 360×740; German and English welcome,
menu and options dialogs with top-bar DE/EN switch, `?lang=de`, document title/lang
and layout-stable option selection (scroll/focus preserved, fixed stepper value
box); German Altenburger-style cards with corner cartouches and crisp French
4-colour / 2-colour vector cards; live Skat card swap and picked-up highlight,
Done after both Skat pickups, Back to Skat undo and further revisions; announcement,
declaration, trick row/winner caption, take-trick button and result dialogs; log,
list, statistics, last-trick overlay; fast AI bidding/play for both human and AI
declarers through complete games; settings persistence; mobile fit (no horizontal
overflow, full two-row hand and controls inside the viewport); PWA cache and cold
offline reload.

---

## License & attribution

Original work and licence (preserved verbatim in [`LICENSE`](LICENSE)):

> **XSkat, Copyright (C) 2014 Gunter Gerhardt** — <http://www.xskat.de/android.html>
> This program is free software; you can redistribute it freely. Use it at your own
> risk; there is NO WARRANTY. Redistribution of modified versions is permitted
> provided that 1. all copyright & permission notices are preserved and 2. either
> (a) only packaging/porting changes are made or (b) the last changer is clearly
> stated, the program is renamed or versioned `x.y.z` (original `x.y` + suffix).

This project satisfies condition 1 and 2b:

- **Changed by:** Dr. Richard Nauber, with the **omp harness**, model
  **DeepSeek V4.1 Flash**, on **2026-12-25**.
- **Renamed / version:** **XSkat PWA 1.7.3** — original XSkat version `1.7`
  (Android packaging by rnauber) / XSkat X11 `4.0`, suffix `.3`.
- **Based on:** [`rnauber/xskat-android`](https://github.com/rnauber/xskat-android)
  (rules/AI/Android UI reference) and
  [`dm3jan/xskat`](https://github.com/dm3jan/xskat) (original X11 4.0 source dump).
- **Card deck:** Gunter Gerhardt, CC BY-SA 3.0, via Wikimedia Commons category
  [German Skat cards (SVG set by Mfrasca)](https://commons.wikimedia.org/wiki/Category:German_Skat_cards_(SVG_set_by_Mfrasca);
  see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for exact files, changes
  and ShareAlike terms.
- **Fonts:** X11 `misc-fixed` (`font-misc-misc`, public domain) via `xfonts-base`.
- **Original ASS Altenburger artwork is not included.** XSkat 4.0 used Altenburger
  images by permission; the Altenburger pattern remains the copyright of
  Spielkartenfabrik Altenburg GmbH / ASS Altenburger.
