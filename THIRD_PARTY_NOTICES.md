# Third-party notices and asset provenance

This file records the licences and provenance of the artwork, typefaces and
upstream code used by **XSkat PWA 1.7.3**. The project as a whole is distributed
under the original XSkat licence in [`LICENSE`](LICENSE).

## 1. XSkat / XSkat Android (program, game rules, UI reference)

- **XSkat** — Copyright © 1994–2014 Gunter Gerhardt, <http://www.xskat.de/xskat.html>
  (historic URL; site currently offline).
- **XSkat X11 4.0 source** used as the visual and rules reference:
  <https://github.com/dm3jan/xskat> (dump of the original XSkat 4.0 C sources),
  with the original upstream descriptions in
  <https://carta.tech/man/xskat/6> and the X11 source's `text.c`, `xio.c`,
  `xio.h`, `cards.c`, `xdial.c`.
- **XSkat Android 1.7** (`rnauber/xskat-android`):
  <https://github.com/rnauber/xskat-android> — Android port of Gunter Gerhardt's
  XSkat used for the rules/AI port and Android UI reference.

Licence: the XSkat permission notice reproduced verbatim in [`LICENSE`](LICENSE).
Web port modifications by Dr. Richard Nauber with the omp harness / DeepSeek
V4.1 Flash, 2026-12-25 (renamed **XSkat PWA**, version **1.7.3**, satisfying
condition 2b of the licence).

### X11 visual references and assets adapted from XSkat 4.0

The following assets are taken from or explicitly inspired by the original X11
XSkat 4.0 `cards.c` / `xio.h` (XSkat licence above):

- **Castle card back** — `back_gif` from `cards.c` → `src/assets/cards/x11/back.png`.
- **French court cards (1.7.3)** — original double-ended **vector illustrations**
  drawn for this PWA in `src/ui/cards.ts` (king, queen, jack with crown/tiara/cap,
  robe, ermine/rose/halberd, chest emblem and decorative backdrop) in the colour
  language of the X11 court figures. The 12 low-resolution court bitmap PNGs used
  in 1.7.2 (derived from X11 `cards.c`) were removed in 1.7.3; no X11 court bitmap
  assets are shipped.
- **French pip layouts** — originally based on the `cnts`/`bigs` tables in
  `xio.h`, converted to percentage positions and balanced/refined for the larger
  four-corner indices in `src/ui/cards.ts`.
- **X11 visual language** — flat `#cccccc` background, Motif 3D bevels, four-corner
  card indices, marker colour red, four-colour French suit mapping (diamonds,
  hearts, spades, clubs; 1.7.3 deepens the four-colour palette for contrast on
  ivory cards while keeping the mapping), and wording/labels from `text.c`
  (`Rearhand`/`Forehand`, `Hinterhand`/`Vorhand`, `Gereizt bis`,
  `Du bist dran !`, `Passe`, etc.).

## 2. German card deck — Gunter Gerhardt's free XSkat German cards

**Author:** Gunter Gerhardt  
**Licence:** Creative Commons Attribution-ShareAlike 3.0 Unported
([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/))  
**Original source:** `http://xskat.de/cardset-xskat-german-large.zip`
(historic URL, currently unreachable), archived on Wikimedia Commons as the
image set [“German Skat cards (SVG set by Mfrasca)”](https://commons.wikimedia.org/wiki/Category:German_Skat_cards_(SVG_set_by_Mfrasca)).
Individual files are titled `Playing card-german-<suit>-<number>…svg` on Commons.

The deck was designed by Gunter Gerhardt for XSkat “to solve copyright issues”
(quoted from the Commons file description) — i.e. as a freely licensed,
traditional German / Altenburger-style Skat deck. Files used in this repository:
`src/assets/cards/german/{schellen,herz,blatt,eichel}-{a,10,k,o,u,9,8,7}.png`.

**Changes made for the PWA:** the Commons SVG cards were fetched as 500-pixel-wide
PNG thumbnails (transparent background preserving the card outline) and renamed
to the PWA's suit/rank keys; the four sixes from the 36-card set were omitted
because Skat uses 32 cards. No artwork content was otherwise altered; the web UI
crops the outer border via CSS and overlays suit-coloured HTML/CSS rank-and-suit
corner cartouches at render time without changing the PNG files.

**ShareAlike:** the adapted German card images in `src/assets/cards/german/` remain
licensed under CC BY-SA 3.0; you may reuse/remix them under that licence with
attribution to Gunter Gerhardt and a link to the licence.

### Why not original ASS Altenburger faces?

The original X11 XSkat 4.0 German deck was used with permission of
**Spielkartenfabrik Altenburg GmbH, Marke ASS Altenburger** (see the credits in
the X11 `text.c`). The Altenburger pattern is a copyrighted house pattern of
ASS Altenburger and is **not** free to redistribute. This PWA therefore does not
include scans or copies of ASS Altenburger cards. Instead it uses Gunter
Gerhardt's freely licensed German deck above, which keeps the traditional German
suits (Eicheln, Blatt/Grün, Herz/Rot, Schellen), double-ended court figures,
Unter/Ober/König (U/O/K) indices and Altenburger-like character without using
ASS Altenburger's protected artwork.

## 3. Typefaces — X11 `misc-fixed` 9x15, 9x15B and 10x20

The X11 XSkat interface used the X11 `misc-fixed` bitmap fonts (`9x15` /
`9x15B`, or `10x20` in large mode). They are reproduced here as pixel-outline
TrueType-derived WOFF2 webfonts:

- `src/assets/fonts/x11-9x15.woff2`
- `src/assets/fonts/x11-9x15-bold.woff2`
- `src/assets/fonts/x11-10x20.woff2`

Source: X.Org `font-misc-misc` as shipped in Debian/Ubuntu `xfonts-base`
(`/usr/share/fonts/X11/misc/9x15.pcf.gz`, `9x15B.pcf.gz`, `10x20.pcf.gz`).

Licence of `font-misc-misc` (from `/usr/share/doc/xfonts-base/copyright`):

> `font-misc-misc/COPYING:`
> “Public domain font. Share and enjoy.”

Conversion script: [`scripts/build_x11_fonts.py`](scripts/build_x11_fonts.py)
(PCF → BDF → TrueType contours per lit pixel → subset WOFF2). No glyph shapes
were redesigned; only the character set was subset to Latin text and common
punctuation, and each lit bitmap pixel became a square vector contour.

## 4. Build-time libraries

- [Vite](https://vite.dev/) — MIT licence (build/dev server only).
- [TypeScript](https://www.typescriptlang.org/) — Apache-2.0 (type-check only).
- [Bun](https://bun.sh/) — test runner/package manager (not shipped at runtime).
- [FontTools](https://github.com/fonttools/fonttools) — MIT licence (used by the
  font build script only; not shipped).

No runtime third-party JavaScript, web fonts, CDNs, analytics or network calls
are included in the PWA.
