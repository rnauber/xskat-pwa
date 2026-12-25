// XSkat PWA — card rendering in the style of the original X11 XSkat.
// - German deck: Gunter Gerhardt's freely licensed German Skat cards
//   (CC BY-SA 3.0, see THIRD_PARTY_NOTICES.md).
// - French / Tournament decks: X11 XSkat court bitmaps, four-corner indices and
//   the original pip placement tables, redrawn crisply as SVG/HTML.
// - Card back: original X11 castle card image (XSkat licence).

import cardBackUrl from '../assets/cards/x11/back.png';
import karoJ from '../assets/cards/x11/karo-j.png';
import karoQ from '../assets/cards/x11/karo-q.png';
import karoK from '../assets/cards/x11/karo-k.png';
import herzJ from '../assets/cards/x11/herz-j.png';
import herzQ from '../assets/cards/x11/herz-q.png';
import herzK from '../assets/cards/x11/herz-k.png';
import pikJ from '../assets/cards/x11/pik-j.png';
import pikQ from '../assets/cards/x11/pik-q.png';
import pikK from '../assets/cards/x11/pik-k.png';
import kreuzJ from '../assets/cards/x11/kreuz-j.png';
import kreuzQ from '../assets/cards/x11/kreuz-q.png';
import kreuzK from '../assets/cards/x11/kreuz-k.png';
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

const FRENCH_COURT: Record<string, string> = {
  '0-2': karoK,
  '0-3': karoQ,
  '0-4': karoJ,
  '1-2': herzK,
  '1-3': herzQ,
  '1-4': herzJ,
  '2-2': pikK,
  '2-3': pikQ,
  '2-4': pikJ,
  '3-2': kreuzK,
  '3-3': kreuzQ,
  '3-4': kreuzJ,
};

const SUIT_SVGS: Record<string, string> = {
  spades:
    '<path d="M12 1.9c-2.8 3.5-7.6 6.6-7.6 10.8 0 2.7 2 4.7 4.5 4.7.9 0 1.7-.2 2.3-.6-.1 2.3-.8 3.9-2.3 5.1h6.2c-1.5-1.2-2.2-2.8-2.3-5.1.6.4 1.4.6 2.3.6 2.5 0 4.5-2 4.5-4.7 0-4.2-4.8-7.3-7.6-10.8Z"/>',
  hearts:
    '<path d="M12 21.4S3.4 16.4 2.1 10.2C1.2 6.2 3.8 2.7 7.4 2.7c1.9 0 3.6.9 4.6 2.5 1-1.6 2.7-2.5 4.6-2.5 3.6 0 6.2 3.5 5.3 7.5C20.6 16.4 12 21.4 12 21.4Z"/>',
  diamonds: '<path d="M12 1.5 21.8 12 12 22.5 2.2 12Z"/>',
  clubs:
    '<circle cx="12" cy="6.8" r="4.2"/><circle cx="6.2" cy="13.2" r="4.2"/><circle cx="17.8" cy="13.2" r="4.2"/><path d="M10.4 12.4h3.2c-.2 3.9.3 6.7 2.5 8.8H7.9c2.2-2.1 2.7-4.9 2.5-8.8Z"/>',
  bells:
    '<path d="M12 2.2c-3.9 0-7 3.8-7 8.5 0 3.9 2.7 7.1 6.4 8.3L10.6 21h2.8l-.8-2c3.7-1.2 6.4-4.4 6.4-8.3 0-4.7-3.1-8.5-7-8.5Z"/><circle cx="12" cy="21.8" r="1.5"/>',
  leaves:
    '<path d="M12 2.1c-4.9 2-8.2 6.1-8.2 10.7 0 3.6 2.3 6.2 5.3 6.2 1.2 0 2.3-.4 2.9-1v3.3h2V18c.6.6 1.7 1 2.9 1 3 0 5.3-2.6 5.3-6.2 0-4.6-3.3-8.7-8.2-10.7Z"/>',
  acorns:
    '<path d="M12 2.2c-.7 1.2-2 1.9-3.2 1.9v2.2h6.4V4.1c-1.2 0-2.5-.7-3.2-1.9Z"/><path d="M5.1 7.4c0-1.2.9-2.1 2.1-2.1h9.6c1.2 0 2.1.9 2.1 2.1 0 1.8-1.4 3.2-3.2 3.2H8.3c-1.8 0-3.2-1.4-3.2-3.2Z"/><path d="M7.6 11h8.8c.3 5-1.1 8.3-4.4 10.7C8.7 19.3 7.3 16 7.6 11Z"/>',
};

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
  [[32, 56]], // Ace: one larger centre pip
  [
    [18, 8], [54, 8], [36, 26], [18, 45], [54, 45],
    [18, 79], [54, 79], [36, 95], [18, 113], [54, 113],
  ], // 10
  [], // King (court image)
  [], // Queen (court image)
  [], // Jack (court image)
  [[18, 8], [54, 8], [18, 45], [54, 45], [36, 62], [18, 79], [54, 79], [18, 113], [54, 113]], // 9
  [[18, 8], [54, 8], [36, 35], [18, 62], [54, 62], [36, 89], [18, 113], [54, 113]], // 8
  [[18, 8], [54, 8], [36, 35], [18, 62], [54, 62], [18, 113], [54, 113]], // 7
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
  const court = FRENCH_COURT[`${suit}-${rank}`];
  if (court) {
    return `<img class="fc-court" src="${court}" alt="" draggable="false">${corners}`;
  }
  const pips = FRENCH_PIPS[rank] ?? [];
  const isAce = rank === RANK.ACE;
  const pipClass = isAce ? 'fc-pip fc-pip-ace' : 'fc-pip';
  const pipHtml = pips.map(([x, y]) => {
    if (isAce) {
      return `<span class="fc-pip fc-pip-ace" style="left:${percentX(32)};top:${percentY(56)};width:${percentX(24)};height:${percentY(26)}">${suitSvg(kind)}</span>`;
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
