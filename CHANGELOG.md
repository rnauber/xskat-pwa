# Changelog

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
