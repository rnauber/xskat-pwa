# Changelog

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
