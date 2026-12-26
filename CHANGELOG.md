# Changelog

## Unreleased

### Changed

- **Larger cards**: increased playing-card sizes across desktop, tablet and phone
  layouts (desktop hand up to 112 px, opponent backs 122 px, stage 136 px) while
  keeping the full table and two-row phone hand within 390×844 and 360×740.

### Fixed

- **Put down hand ordering**: each Skat pickup now re-sorts the hand immediately
  (matching XSkat's `initscr(0, 1)` after `hndl_druecken`), so picked-up cards no
  longer appear out of order during discard.
- **Declarer and game visibility**: the table topline now names the auction
  winner and the declared game (`Alleinspieler: Androida · Spiel: Rot · Reizwert 20`),
  and the declarer seat is marked in red; card counts use proper singular/plural
  forms (`1 card` / `1 Karte`).

## 1.7.3 — 2026-12-25

Card readability and language polish, discard-flow fix, and options dialog
stability. Rules/AI unchanged.

### Added

- Permanent **DE / EN** language switch in the top bar, plus language selectors
  in the welcome dialog, menu and options; German auto-detection from the browser
  language and `?lang=de` / `?lang=en` URL override.
- Full German localization pass: document `lang`, page title, meta description,
  statistics hints, Schieberamsch aria label, discard swap instructions and
  updated card/about copy.
- New card-art system in `src/ui/cards.ts` and `src/styles.css`:
  - warm ivory double-framed card shells with subtle depth and crisp dark outline;
  - German cards: suit-coloured HTML/CSS corner cartouches (rank + refined suit
    icon) that fully cover the source deck’s corner token, plus a CSS-only outer
    border crop; source PNGs unchanged;
  - French / Tournament decks: newly drawn double-ended **vector court figures**
    (king, queen, jack) replacing the low-resolution X11 court bitmaps, with
    decorative backdrop, chest emblem and X11-inspired colours;
  - balanced, centred pip layouts clear of the larger four-corner French indices,
    larger ace emblems and deepened high-contrast four-colour palette;
  - larger desktop card scale (hand 104 px, opponent backs 114 px, stage 126 px)
    and visible keyboard focus ring on hand cards.
- Engine regression tests for immediate Skat card swaps, alternating Skat slots,
  swapping a picked-up Skat card back, Schieberamsch Jack validation and
  `returnToDiscard` with the live Skat; suite now 38 tests / 7,165 assertions.

### Fixed

- **Putting cards in the Skat**: tapping a hand card now immediately swaps it
  with the highlighted Skat slot and puts that Skat card into the hand (highlighted
  green), matching XSkat’s `hndl_druecken`; both Skat cards must be picked up
  (0/2 → 2/2) before Done is enabled, further swaps can revise the put-down, and
  Back to Skat reopens the current put-down instead of a stale selection.
- **Options dialog wiggle**: segmented buttons use uniform bold widths, the
  take-trick stepper has a fixed value box, the German/French card-letter row keeps
  a stable height, the desktop dialog is compact enough to avoid scrolling, and
  renders now preserve modal scroll position and focused control across option
  changes.
- Localized remaining hardcoded English statistics hints and Schieberamsch
  accessibility label.
- Mobile/final usability polish: non-breaking seat metadata items with concise
  German labels (“Punkte”, “Gesamt”) so phone and portrait-tablet seats wrap
  cleanly without dangling separators or split scores; compact welcome modal on
  ≤ 390 px phones so Start stays visible; shorter install-strip copy; visible
  install-strip dismiss button and statistics player-filter arrows; cancelling
  Menu → New game returns to the menu instead of opening Options.

### Changed

- Removed obsolete X11 French court bitmap assets and updated in-app About,
  README, THIRD_PARTY_NOTICES and attribution for the vector court art.
- Version bump to **XSkat PWA 1.7.3** (still `1.7.x` per the XSkat licence).

## 1.7.2 — 2026-12-25

X11 Edition rework — visual and asset overhaul toward the original X11 XSkat 4.0
(Gunter Gerhardt), with rules/AI unchanged.

### Added

- Default **German deck in Altenburger style**: Gunter Gerhardt's freely licensed
  German Skat cards (CC BY-SA 3.0, Wikimedia Commons), 32 cards as high-resolution
  PNGs. Original ASS Altenburger artwork is copyrighted and not included.
- High-contrast HTML/CSS rank-and-suit corner badges overlaid on the German card
  art for faster at-a-glance reading (the card PNGs are unmodified).
- X11 French / Tournament decks: original X11 court bitmaps (mirrored to
  double-ended cards), four-corner rank indices, exact X11 pip placement tables
  and the X11 four-colour / two-colour palettes.
- Original X11 castle card back extracted from `cards.c`.
- Exact X11 bitmap typefaces (`9x15`, `9x15B`, `10x20`, public-domain
  `font-misc-misc`) converted pixel-for-pixel to WOFF2 via
  `scripts/build_x11_fonts.py`.
- `THIRD_PARTY_NOTICES.md` documenting every asset, font, licence and change.
- Dedicated `src/assets/fonts`, `src/assets/cards/german`, `src/assets/cards/x11`.

### Changed

- Full UI restyle to X11 / Motif character: flat `#cccccc` workspace, 3D bevel
  buttons with red focus/pressed mark, square dialogs with black borders, X11
  bitmap-font hierarchy, `Rearhand`/`Forehand` (`Hinterhand`/`Vorhand`) seats and
  red corner brackets for the active player.
- Readability pass: contract line, seat roles, table talk, top bar and bid/action
  buttons use the 20 px X11 large face; cards scale with the window (hand up to
  102 px wide, opponent backs 112 px, stage 124 px) and the table fills the
  viewport height with controls above the hand.
- Unified centre stage: Skat is shown during bidding/discard/declaration and
  replaced by the trick row during play, as in X11; trick cards sit touching in
  three seat slots with a red winner outline and plain-text caption, plus a fixed
  caption area so prompts and trick results do not shift the layout.
- Welcome, menu, options, about, result, discard, announcement, stats, list, log
  and replay screens converted to Motif grey dialogs; X11 menu wording and
  groupings (`A mouse click or ESC / F1…`).
- X11 wording/punctuation in both languages (`It's your turn !`, `Du bist dran !`,
  `Overbid !`, `Überreizt !`, `Passe`, numeric bid buttons, `Yes`/`Ja`).
- German deck is the default for new installs; French 4-colour and 2-colour decks
  follow the original X11 card faces; card-letter options apply to French decks
  only (German deck has U/O/K baked into the artwork).
- Responsive layout retuned for X11 proportions on desktop and a fit-to-viewport
  phone layout that switches the hand to two rows of five non-overlapping,
  full-face cards (390×844; compact short-screen rules fit 360×740), with scrollable
  dialogs and larger close targets. Portrait tablets (721–900 px wide, ≥ 850 px
  tall) also use the two-row hand with enlarged table cards; short/wide tablet
  viewports keep the compact single-row hand.

### Kept

- Rules, AI heuristics, PRNG, list/statistics/protocol format, replay, autosave,
  hints, discard undo, keyboard shortcuts, PWA install/offline behaviour and all
  35 engine tests (7,119 assertions).

## 1.7.1 — 2026-12-25

First web/PWA release, ported from XSkat Android 1.7 (Gunter Gerhardt; Android
packaging by rnauber). Changed by Dr. Richard Nauber with the omp harness and
DeepSeek V4.1 Flash.

### Added

- Complete single-player Skat engine ported from `XSkat.java`: bidding ladder and
  AI maxima, declarer hand/pick-up/discard/announcement flow, Kontra/Re/Konre,
  suit/Grand/Null/Ramsch scoring, settlement, list, log, replay, statistics.
- Ported XSkat play AI for suit/Grand, Null and Ramsch, plus Schieberamsch offer
  AI and the original 32-bit PRNG.
- Modernized classic card-table UI: responsive desktop/tablet/phone layouts,
  SVG suits for Tournament/French/German decks, castle card back, result tiles,
  contract glyphs, bottom sheets on phones, keyboard shortcuts.
- Installable offline PWA: manifest, 192/512/maskable icons, Apple touch icon,
  generated precaching service worker, offline navigation fallback, install
  prompt, update banner and connection toasts.
- Local autosave/resume of games, options, list and statistics.
- Bilingual English/German UI, EN/DE help text, rules summary and About/license
  screen preserving the XSkat copyright and permission notice.
- Bun test suite (35 tests, 7,119 assertions) covering scoring vectors, list
  settlement/folding, bidding/declarer validation, discard undo, replay rotation,
  Schieberamsch, Kontra/Re/Konre and large multi-seed full-game simulations.

### Changed / fixed relative to XSkat Android 1.7

- Grand Spitze uses the Club Jack rather than the upstream Diamond-Jack literal.
- Game statistics use actual win/loss outcome instead of “more than 60 points”.
- Ramsch statistics totals are shown consistently; statistics deletion persists
  immediately.
- Hidden/unwired Android legacy features (Bock, Grandhand series, Klopfen,
  Revolution, Spitze, old rules) are not exposed.
- UI/visual layer, packaging and assets replaced by a PWA; rules and AI heuristics
  retained.
