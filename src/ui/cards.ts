// XSkat PWA — card rendering in the style of the original X11 XSkat.
// - German deck: Gunter Gerhardt's freely licensed German Skat cards
//   (CC BY-SA 3.0, see THIRD_PARTY_NOTICES.md), framed with HTML/CSS corner
//   cartouches for high-contrast reading.
// - French / Tournament decks: redrawn double-ended vector court figures,
//   four-corner indices and balanced pip layouts in the X11 colour language.
// - Card back: original X11 castle card image (XSkat licence).

import cardBackUrl from '../assets/cards/x11/back.png';
import type { DeckStyle, FaceStyle, Language } from '../engine/constants.ts';
import { RANK } from '../engine/constants.ts';
import { rankLabel, suitGlyphKind, suitLabel } from '../i18n.ts';

const GERMAN_MODULES = import.meta.glob('../assets/cards/german/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const GERMAN_SUIT_KEYS = ['schellen', 'hart', 'blatt', 'eichel'];
const GERMAN_RANK_KEYS = ['a', '10', 'k', 'o', 'u', '9', '8', '7'];

function germanCardUrl(suit: number, rank: number): string | null {
  const key = `${GERMAN_SUIT_KEYS[suit]}-${GERMAN_RANK_KEYS[rank]}`;
  return GERMAN_MODULES[`../assets/cards/german/${key}.png`] ?? null;
}

const SUIT_SVGS: Record<string, string> = {
  spades:
    '<path d="M12 1.7c-1.2 2.1-3.1 3.6-5.1 5.3C4.3 8.8 2.2 10.8 2.2 13.4c0 2.8 2.1 4.9 4.7 4.9 1 0 1.9-.2 2.7-.7-.2 2.1-.9 3.4-2.1 4.4h9c-1.2-1-1.9-2.3-2.1-4.4.8.5 1.7.7 2.7.7 2.6 0 4.7-2.1 4.7-4.9 0-2.6-2.1-4.6-4.7-6.4-2-1.7-3.9-3.2-5.1-5.3Z"/>',
  hearts:
    '<path d="M12 21.8C9.7 19.9 2 14.6 2 8.9 2 5.2 4.8 2.4 8.2 2.4c1.6 0 3 .8 3.8 2.1.8-1.3 2.2-2.1 3.8-2.1 3.4 0 6.2 2.8 6.2 6.5 0 5.7-7.7 11-10 12.9Z"/>',
  diamonds: '<path d="M12 1.4 21.9 12 12 22.6 2.1 12Z"/>',
  clubs:
    '<circle cx="12" cy="6.6" r="4.3"/><circle cx="6.1" cy="13" r="4.3"/><circle cx="17.9" cy="13" r="4.3"/><path d="M10.2 12.6h3.6c-.2 3.7.4 6.1 2.4 8.1H7.8c2-2 2.6-4.4 2.4-8.1Z"/>',
  bells:
    '<path d="M9.7 4.1a2.3 2.3 0 0 1 4.6 0v.5c0 .6.2 1.2.5 1.7 1.4 2.9 3 5.9 4.1 9 .4 1-.2 1.8-1.3 1.8H6.4c-1.1 0-1.7-.8-1.3-1.8 1.1-3.1 2.7-6.1 4.1-9 .3-.5.5-1.1.5-1.7v-.5Z"/><circle cx="12" cy="20.8" r="2"/>',
  leaves:
    '<path d="M12 1.7c1.7 2.1 3.9 3.5 5.7 5.5 2 2.2 3.2 4.7 3.2 7.4 0 2.5-1.7 4.3-4 4.3-1.3 0-2.5-.5-3.4-1.4v4.6h-3v-4.6c-.9.9-2.1 1.4-3.4 1.4-2.3 0-4-1.8-4-4.3 0-2.7 1.2-5.2 3.2-7.4 1.8-2 4-3.4 5.7-5.5Z"/>',
  acorns:
    '<path d="M12 1.7c.4 1.4 1.5 2.2 2.8 2.5l-.4 2.1H9.6l-.4-2.1C10.5 3.9 11.6 3.1 12 1.7Z"/><path d="M6.1 7.2c.3-1.4 1.5-2.3 3-2.3h5.8c1.5 0 2.7.9 3 2.3l.7 2.6c.3 1-.4 1.9-1.4 1.9H6.8c-1 0-1.7-.9-1.4-1.9l.7-2.6Z"/><path d="M7.5 13.1h9c.5 4.1-.8 7.3-4.5 10-3.7-2.7-5-5.9-4.5-10Z"/>',
};

const INK = '#1b1713';
const SKIN = '#f2c7a2';
const SKIN_SHADE = '#d99d73';
const GOLD = '#d6a01d';
const GOLD_DARK = '#9c6a00';
const CREAM = '#fff6e2';
const STEEL = '#d8dde2';

interface CourtPalette {
  accent: string;
  accentDark: string;
  robe: string;
  robe2: string;
  jewel: string;
  wash: string;
}

const COURT_PALETTES: Record<string, CourtPalette> = {
  diamonds: { accent: '#b87000', accentDark: '#8a4f00', robe: '#285092', robe2: '#d79a14', jewel: '#c9142e', wash: '#f7e7c4' },
  hearts: { accent: '#c9142e', accentDark: '#930b1f', robe: '#c9142e', robe2: '#244a8e', jewel: '#d6a01d', wash: '#f8dde0' },
  spades: { accent: '#087a3a', accentDark: '#045728', robe: '#176b3a', robe2: '#244a8e', jewel: '#d6a01d', wash: '#dcefe2' },
  clubs: { accent: '#1b1713', accentDark: '#0d0b09', robe: '#27498c', robe2: '#d6a01d', jewel: '#c9142e', wash: '#e1e7f2' },
};

function miniSuit(kind: string, cx: number, cy: number, size: number, fill: string): string {
  const inner = SUIT_SVGS[kind] ?? SUIT_SVGS.spades;
  return `<g transform="translate(${(cx - size / 2).toFixed(2)} ${(cy - size / 2).toFixed(2)}) scale(${(size / 24).toFixed(4)})" fill="${fill}">${inner}</g>`;
}

function courtBackdrop(pal: CourtPalette): string {
  return `
    <path d="M44 5 75 69 44 133 13 69Z" fill="${pal.wash}" stroke="${pal.accent}" stroke-opacity=".4" stroke-width="1"/>
    <path d="M44 13C60 31 67 49 67 69s-7 38-23 56C28 107 21 89 21 69s7-38 23-56Z" fill="none" stroke="${pal.accent}" stroke-opacity=".28" stroke-width=".9"/>`;
}

function courtKing(pal: CourtPalette, kind: string): string {
  return `
    <path d="M25 46c2-6 8-9 19-9s17 3 19 9l6 23H19l6-23Z" fill="${pal.robe}" stroke="${INK}" stroke-width="1"/>
    <path d="M26 45c-5 3-8 8-6 12 2 3 6 2 9-2l4-6" fill="${pal.robe}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M62 45c5 3 8 8 6 12-2 3-6 2-9-2l-4-6" fill="${pal.robe}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M31 40c4-3 9-4 13-4s9 1 13 4l4 29H27l4-29Z" fill="${CREAM}" stroke="${INK}" stroke-width=".9"/>
    <g fill="${INK}"><circle cx="30" cy="48" r=".9"/><circle cx="29.2" cy="56" r=".9"/><circle cx="32" cy="63" r=".9"/><circle cx="58" cy="48" r=".9"/><circle cx="58.8" cy="56" r=".9"/><circle cx="56" cy="63" r=".9"/></g>
    <path d="M36 42h16l5 27H31l5-27Z" fill="${pal.robe2}" stroke="${INK}" stroke-width=".9"/>
    <path d="M36.3 43 32 68M51.7 43 56 68" fill="none" stroke="${GOLD}" stroke-width="1.4"/>
    <circle cx="44" cy="53" r="5.4" fill="${CREAM}" stroke="${GOLD}" stroke-width="1.5"/>
    ${miniSuit(kind, 44, 53, 7, pal.accentDark)}
    <path d="M35 27c0-7 4-10 9-10s9 3 9 10l-1 9H36l-1-9Z" fill="#5a3620" stroke="${INK}" stroke-width=".8"/>
    <circle cx="37.6" cy="28.5" r="1.5" fill="${SKIN}" stroke="${INK}" stroke-width=".6"/>
    <circle cx="50.4" cy="28.5" r="1.5" fill="${SKIN}" stroke="${INK}" stroke-width=".6"/>
    <ellipse cx="44" cy="28" rx="6.1" ry="7.1" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="41.8" cy="27.2" r=".8" fill="${INK}"/><circle cx="46.2" cy="27.2" r=".8" fill="${INK}"/>
    <path d="M44 28.4l-1 3.2h2Z" fill="${SKIN_SHADE}"/>
    <path d="M39.7 33.3c2.8 1.3 5.8 1.3 8.6 0 .6 3.4-1.6 5.9-4.3 5.9s-4.9-2.5-4.3-5.9Z" fill="#5a3620" stroke="${INK}" stroke-width=".7"/>
    <path d="M33 20.5 34.5 10.5 39.2 15.5 44 8.5 48.8 15.5 53.5 10.5 55 20.5Z" fill="${GOLD}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <rect x="33" y="19" width="22" height="3.6" rx="1" fill="${pal.robe}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="44" cy="12" r="1.4" fill="${pal.jewel}"/><circle cx="36" cy="14.5" r=".9" fill="${pal.jewel}"/><circle cx="52" cy="14.5" r=".9" fill="${pal.jewel}"/>
    <circle cx="38.5" cy="20.8" r=".8" fill="${CREAM}"/><circle cx="49.5" cy="20.8" r=".8" fill="${CREAM}"/>
    <circle cx="20.5" cy="51.5" r="5" fill="${GOLD}" stroke="${INK}" stroke-width=".9"/>
    <path d="M20.5 47.4v8.2M16.4 51.5h8.2" fill="none" stroke="${GOLD_DARK}" stroke-width=".8"/>
    <circle cx="21.5" cy="58.5" r="2.7" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <path d="M63 29.5 65.5 34v22.5h-5V34Z" fill="${STEEL}" stroke="${INK}" stroke-width=".8"/>
    <path d="M63 24.5 66 30h-6Z" fill="${STEEL}" stroke="${INK}" stroke-width=".8"/>
    <rect x="58.2" y="56.5" width="9.6" height="2.7" rx="1" fill="${GOLD}" stroke="${INK}" stroke-width=".7"/>
    <rect x="61.7" y="59" width="2.6" height="6.3" fill="${pal.robe}" stroke="${INK}" stroke-width=".7"/>
    <circle cx="64" cy="62" r="2.7" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>`;
}

function courtQueen(pal: CourtPalette, kind: string): string {
  return `
    <path d="M31 24c0-7 5-12 13-12s13 5 13 12c0 7-2 13-5 17l-3 3H39l-3-3c-3-4-5-10-5-17Z" fill="#b37a2d" stroke="${INK}" stroke-width=".8"/>
    <path d="M27 44c3-5 8-7 17-7s14 2 17 7l5 25H22l5-25Z" fill="${pal.robe}" stroke="${INK}" stroke-width="1"/>
    <ellipse cx="25.5" cy="48" rx="5.4" ry="6.4" fill="${pal.robe2}" stroke="${INK}" stroke-width=".9"/>
    <ellipse cx="62.5" cy="48" rx="5.4" ry="6.4" fill="${pal.robe2}" stroke="${INK}" stroke-width=".9"/>
    <path d="M25.5 44.5c-2.5 2-3 5-1.5 7.5M62.5 44.5c2.5 2 3 5 1.5 7.5" fill="none" stroke="${GOLD}" stroke-width="1"/>
    <path d="M35 41c2 5 5 7 9 7s7-2 9-7c-3-3-6-4-9-4s-6 1-9 4Z" fill="${CREAM}" stroke="${INK}" stroke-width=".8"/>
    <path d="M31 46c6 2 20 2 26 0M32.5 51c7 2 16 2 23 0" fill="none" stroke="${GOLD}" stroke-width="1"/>
    <path d="M42 52h4M44 50v10M40 57l8 4M48 57l-8 4" fill="none" stroke="${GOLD}" stroke-width=".8"/>
    <circle cx="44" cy="65" r="2.2" fill="${pal.jewel}" stroke="${GOLD}" stroke-width=".8"/>
    <rect x="41" y="34" width="6" height="6" fill="${SKIN}" stroke="${INK}" stroke-width=".6"/>
    <path d="M39.5 38c3 3 6 3 9 0" fill="none" stroke="${GOLD}" stroke-width="1.2"/>
    <circle cx="44" cy="39.5" r="1.3" fill="${pal.jewel}" stroke="${GOLD}" stroke-width=".6"/>
    <ellipse cx="44" cy="28.5" rx="5.7" ry="6.8" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <path d="M38.5 26c1-5 3.5-7 5.5-7s4.5 2 5.5 7c-1.5-2-3.5-3-5.5-3s-4 1-5.5 3Z" fill="#b37a2d" stroke="${INK}" stroke-width=".7"/>
    <circle cx="41.8" cy="28.2" r=".7" fill="${INK}"/><circle cx="46.2" cy="28.2" r=".7" fill="${INK}"/>
    <path d="M41.3 26.5l1.1-.5M46.7 26.5l-1.1-.5" fill="none" stroke="${INK}" stroke-width=".6"/>
    <path d="M42 32.2c1.3 1 2.7 1 4 0" fill="none" stroke="#b3122a" stroke-width="1"/>
    <circle cx="37.4" cy="30.5" r="1.1" fill="${GOLD}" stroke="${INK}" stroke-width=".4"/><circle cx="50.6" cy="30.5" r="1.1" fill="${GOLD}" stroke="${INK}" stroke-width=".4"/>
    <path d="M35 18 37 10 40.5 14 44 7.5 47.5 14 51 10 53 18Z" fill="${GOLD}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>
    <rect x="35" y="16.8" width="18" height="2.6" rx=".8" fill="${pal.robe}" stroke="${INK}" stroke-width=".7"/>
    <circle cx="44" cy="10.5" r="1.2" fill="${pal.jewel}"/><circle cx="37.7" cy="12.8" r=".8" fill="${pal.jewel}"/><circle cx="50.3" cy="12.8" r=".8" fill="${pal.jewel}"/>
    <path d="M21 63c-.5-4 .2-8 1.5-10" fill="none" stroke="#2f7a3a" stroke-width="1"/>
    <path d="M20 58c-3-1-4-3-4-5 2 .2 4 1.7 4 5Z" fill="#2f7a3a" stroke="${INK}" stroke-width=".5"/>
    <circle cx="21" cy="50" r="3.2" fill="${pal.jewel}" stroke="${INK}" stroke-width=".7"/>
    <path d="M21 47.3c1.4 1 1.4 4.6 0 5.4-1.4-.8-1.4-4.4 0-5.4Z" fill="${CREAM}" opacity=".75"/>
    <circle cx="23" cy="59.5" r="2.6" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <path d="M63 60 68 45l5.5 3.8L67.5 63Z" fill="${CREAM}" stroke="${INK}" stroke-width=".8"/>
    <path d="M66 61 71.2 47.7M67 62 73 50" fill="none" stroke="${GOLD}" stroke-width=".8"/>
    <circle cx="64" cy="61.5" r="2.6" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>`;
}

function courtJack(pal: CourtPalette, kind: string): string {
  return `
    <path d="M28 43c3-4 8-6 16-6s13 2 16 6l5 26H23l5-26Z" fill="${pal.robe2}" stroke="${INK}" stroke-width="1"/>
    <path d="M30 44l4-1 22 23-4 2Z" fill="${pal.robe}" stroke="${INK}" stroke-width=".7"/>
    <path d="M39 42h10l4 27H35l4-27Z" fill="${CREAM}" stroke="${INK}" stroke-width=".8"/>
    <path d="M34 39 44 47 54 39" fill="none" stroke="${pal.accent}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="44" cy="52" r="5.2" fill="${pal.robe}" stroke="${GOLD}" stroke-width="1.4"/>
    ${miniSuit(kind, 44, 52, 6.6, CREAM)}
    <rect x="27" y="60" width="34" height="3.3" fill="${pal.accentDark}" stroke="${INK}" stroke-width=".7"/>
    <rect x="41.5" y="59" width="5" height="5.2" rx=".8" fill="${GOLD}" stroke="${INK}" stroke-width=".7"/>
    <rect x="43" y="60.4" width="2" height="2.4" fill="${pal.accentDark}"/>
    <path d="M29 43c-6 2-9 7-8 12 1 3 5 3 8 0l5-6" fill="${pal.robe}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M59 43c6 2 9 7 8 12-1 3-5 3-8 0l-5-6" fill="${pal.robe}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M31 22c1-6 5-9 13-9s12 3 13 9c-3 1.6-7.5 2.2-13 2.2S34 23.6 31 22Z" fill="${pal.robe}" stroke="${INK}" stroke-width=".9"/>
    <path d="M32.5 21.5c3.5-2 19.5-2 23 0l1.4 3.4H31.1l1.4-3.4Z" fill="${pal.robe2}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="44" cy="17.8" r="1.6" fill="${GOLD}" stroke="${INK}" stroke-width=".5"/>
    <path d="M51 17c4-7 8-10 12-10-1 5-4 9-9 13-1.4 1-3.2-.5-3-3Z" fill="${pal.jewel}" stroke="${INK}" stroke-width=".8"/>
    <path d="M52.5 16.5c3-4 6-7 9-9" fill="none" stroke="${CREAM}" stroke-width=".8"/>
    <path d="M36 25c-1 4-1 8 1 12l2 2h10l2-2c2-4 2-8 1-12l-2-4H38l-2 4Z" fill="#5a3620" stroke="${INK}" stroke-width=".7"/>
    <ellipse cx="44" cy="29" rx="5.4" ry="6.6" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="41.8" cy="28.3" r=".75" fill="${INK}"/><circle cx="46.2" cy="28.3" r=".75" fill="${INK}"/>
    <path d="M44 29.5l-.9 2.8h1.8Z" fill="${SKIN_SHADE}"/>
    <path d="M41.5 33.5c1.7 1.4 3.3 1.4 5 0" fill="none" stroke="${INK}" stroke-width=".8"/>
    <path d="M38 37h12" fill="none" stroke="${CREAM}" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="20.5" y="27" width="2.3" height="42" fill="#7a5a36" stroke="${INK}" stroke-width=".7"/>
    <path d="M22 33c6-2 10 0 12 4l-4 4c-3-2-5.5-2-8-1Z" fill="${STEEL}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>
    <path d="M21.6 27 22 21.5l1.2 5.5Z" fill="${STEEL}" stroke="${INK}" stroke-width=".7"/>
    <circle cx="24" cy="55" r="2.6" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>
    <circle cx="63.5" cy="55.5" r="2.6" fill="${SKIN}" stroke="${INK}" stroke-width=".8"/>`;
}

function courtSvg(rank: number, kind: string): string {
  const pal = COURT_PALETTES[kind] ?? COURT_PALETTES.spades;
  const fig = rank === RANK.KING ? courtKing(pal, kind) : rank === RANK.QUEEN ? courtQueen(pal, kind) : courtJack(pal, kind);
  return `<svg class="fc-court-svg" viewBox="0 0 88 138" aria-hidden="true" focusable="false">
    ${courtBackdrop(pal)}
    <g>${fig}</g>
    <g transform="rotate(180 44 69)">${fig}</g>
    <line x1="8" y1="69" x2="80" y2="69" stroke="${INK}" stroke-width="1.2"/>
  </svg>`;
}

export function suitSvg(kind: string, className = ''): string {
  const inner = SUIT_SVGS[kind] ?? SUIT_SVGS.spades;
  return `<svg class="suit-svg ${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${inner}</svg>`;
}

export function suitColorClass(deckStyle: DeckStyle, suit: number): string {
  if (deckStyle === 'german') {
    if (suit === 0) return 'tone-gold';
    if (suit === 1) return 'tone-red';
    if (suit === 2) return 'tone-green';
    return 'tone-acorn';
  }
  if (deckStyle === 'french') {
    return suit === 0 || suit === 1 ? 'tone-red' : 'tone-ink';
  }
  if (suit === 0) return 'tone-gold';
  if (suit === 1) return 'tone-red';
  if (suit === 2) return 'tone-green';
  return 'tone-ink';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

/** X11 `bigs` pip table converted to 88x138 card pixels (top-left of each 17x18 pip). */
const FRENCH_PIPS: Array<Array<[number, number]>> = [
  [[35.5, 52.5]], // Ace: one larger centre pip (overridden below)
  [
    [23, 8], [48, 8], [35.5, 27], [23, 46], [48, 46],
    [23, 74], [48, 74], [35.5, 93], [23, 112], [48, 112],
  ], // 10
  [], // King (vector court figure)
  [], // Queen (vector court figure)
  [], // Jack (vector court figure)
  [[23, 8], [48, 8], [23, 38], [48, 38], [35.5, 60], [23, 82], [48, 82], [23, 112], [48, 112]], // 9
  [[23, 8], [48, 8], [35.5, 34], [23, 60], [48, 60], [35.5, 86], [23, 112], [48, 112]], // 8
  [[23, 8], [48, 8], [35.5, 34], [23, 60], [48, 60], [23, 112], [48, 112]], // 7
];

function percentX(v: number): string {
  return `${((v / 88) * 100).toFixed(3)}%`;
}

function percentY(v: number): string {
  return `${((v / 138) * 100).toFixed(3)}%`;
}

function frenchInner(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const rank = card & 7;
  const kind = suitGlyphKind('tournament', suit);
  const text = rankLabel(opts.faceStyle, rank);
  const corner = `<span class="fc-rank">${escapeHtml(text)}</span><span class="fc-corner-suit">${suitSvg(kind)}</span>`;
  const corners = `
    <span class="fc-corner fc-tl">${corner}</span>
    <span class="fc-corner fc-tr">${corner}</span>
    <span class="fc-corner fc-bl">${corner}</span>
    <span class="fc-corner fc-br">${corner}</span>`;
  if (rank === RANK.KING || rank === RANK.QUEEN || rank === RANK.JACK) {
    return `${courtSvg(rank, kind)}${corners}`;
  }
  const pips = FRENCH_PIPS[rank] ?? [];
  const isAce = rank === RANK.ACE;
  const pipClass = isAce ? 'fc-pip fc-pip-ace' : 'fc-pip';
  const pipHtml = pips.map(([x, y]) => {
    if (isAce) {
      return `<span class="fc-pip fc-pip-ace" style="left:${percentX(29)};top:${percentY(52.5)};width:${percentX(30)};height:${percentY(33)}">${suitSvg(kind)}</span>`;
    }
    return `<span class="${pipClass}" style="left:${percentX(x)};top:${percentY(y)};width:${percentX(17)};height:${percentY(18)}">${suitSvg(kind)}</span>`;
  }).join('');
  return `${pipHtml}${corners}`;
}

export interface CardRenderOptions {
  faceStyle: FaceStyle;
  deckStyle: DeckStyle;
  language: Language;
  size?: 'opp' | 'xs' | 'sm' | 'md' | 'lg';
  extraClass?: string;
  dataCard?: boolean;
  disabled?: boolean;
  indexLabel?: string;
  action?: 'play-card' | 'discard-card';
}

function cardAriaLabel(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const rank = card & 7;
  return `${suitLabel(opts.language, opts.deckStyle, suit)} ${rankLabel(opts.faceStyle, rank)}`;
}

function cardClasses(card: number, opts: CardRenderOptions, base: string[]): string {
  const suit = card >> 3;
  const germanUrl = opts.deckStyle === 'german' ? germanCardUrl(suit, card & 7) : null;
  const deckClass = germanUrl ? 'pc-german' : 'pc-french';
  return [...base, deckClass, `pc-${opts.size ?? 'md'}`, suitColorClass(opts.deckStyle, suit), opts.extraClass ?? '']
    .filter(Boolean)
    .join(' ');
}

/** High-contrast corner badges for the detailed German Altenburger-style art. */
function germanIndices(suit: number, rank: number): string {
  const text = rankLabel('UOK', rank);
  const kind = suitGlyphKind('german', suit);
  const corner = `<b>${escapeHtml(text)}</b>${suitSvg(kind, 'gi-suit')}`;
  return `<span class="gi gi-tl" aria-hidden="true">${corner}</span><span class="gi gi-br" aria-hidden="true">${corner}</span>`;
}

function cardBody(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const rank = card & 7;
  if (opts.deckStyle === 'german') {
    const url = germanCardUrl(suit, rank);
    if (url) return `<img class="pc-img" src="${url}" alt="" draggable="false">${germanIndices(suit, rank)}`;
  }
  return frenchInner(card, opts);
}

/** Renders a static card on the table (trick, skat, protocol, etc.). */
export function renderTableCard(card: number, opts: CardRenderOptions): string {
  if (card < 0) {
    return `<div class="pc pc-empty ${opts.size ? `pc-${opts.size}` : 'pc-md'} ${opts.extraClass ?? ''}" aria-hidden="true"></div>`;
  }
  const cls = cardClasses(card, opts, ['pc']);
  return `<div class="${cls}" data-card="${card}" role="img" aria-label="${escapeHtml(cardAriaLabel(card, opts))}">${cardBody(card, opts)}</div>`;
}

/** Renders an interactive hand card. `card` must be >= 0. */
export function renderHandCard(card: number, opts: CardRenderOptions): string {
  const cls = cardClasses(card, opts, ['pc', 'pc-hand']);
  const disabled = opts.disabled ? ' disabled' : '';
  const action = opts.action ? ` data-action="${opts.action}"` : '';
  return `<button type="button" class="${cls}" data-card="${card}"${action} aria-label="${escapeHtml(cardAriaLabel(card, opts))}"${disabled}>${cardBody(card, opts)}</button>`;
}

export function renderCardBack(opts: { size?: 'opp' | 'xs' | 'sm' | 'md' | 'lg'; extraClass?: string; animateClass?: string } = {}): string {
  const cls = ['pc', 'pc-back', `pc-${opts.size ?? 'sm'}`, opts.extraClass ?? '', opts.animateClass ?? ''].filter(Boolean).join(' ');
  return `<div class="${cls}" aria-hidden="true"><img src="${cardBackUrl}" alt="" draggable="false"></div>`;
}
