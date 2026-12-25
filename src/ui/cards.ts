import cardBackUrl from '../assets/card-back.svg';
import type { DeckStyle, FaceStyle, Language } from '../engine/constants.ts';
import { RANK } from '../engine/constants.ts';
import { rankLabel, suitGlyphKind, suitLabel } from '../i18n.ts';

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

export interface CardRenderOptions {
  faceStyle: FaceStyle;
  deckStyle: DeckStyle;
  language: Language;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  extraClass?: string;
  dataCard?: boolean;
  disabled?: boolean;
  indexLabel?: string;
  action?: 'play-card' | 'discard-card';
}

function cardInner(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const rank = card & 7;
  const label = rankLabel(opts.faceStyle, rank);
  const kind = suitGlyphKind(opts.deckStyle, suit);
  const corner = `<span class="pc-rank">${label}</span>${suitSvg(kind, 'pc-suit-small')}`;
  return `
    <span class="pc-corner pc-tl">${corner}</span>
    <span class="pc-center">${suitSvg(kind, 'pc-suit-large')}</span>
    <span class="pc-corner pc-br">${corner}</span>
  `;
}

function cardAriaLabel(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const rank = card & 7;
  return `${suitLabel(opts.language, opts.deckStyle, suit)} ${rankLabel(opts.faceStyle, rank)}`;
}

/** Renders a static card on the table (trick, skat, protocol, etc.). */
export function renderTableCard(card: number, opts: CardRenderOptions): string {
  if (card < 0) {
    return `<div class="pc pc-empty ${opts.size ? `pc-${opts.size}` : 'pc-md'} ${opts.extraClass ?? ''}" aria-hidden="true"></div>`;
  }
  const suit = card >> 3;
  const cls = [
    'pc',
    `pc-${opts.size ?? 'md'}`,
    suitColorClass(opts.deckStyle, suit),
    opts.extraClass ?? '',
  ].filter(Boolean).join(' ');
  return `<div class="${cls}" data-card="${card}" role="img" aria-label="${escapeHtml(cardAriaLabel(card, opts))}">${cardInner(card, opts)}</div>`;
}

/** Renders an interactive hand card. `card` must be >= 0. */
export function renderHandCard(card: number, opts: CardRenderOptions): string {
  const suit = card >> 3;
  const cls = [
    'pc',
    'pc-hand',
    `pc-${opts.size ?? 'md'}`,
    suitColorClass(opts.deckStyle, suit),
    opts.extraClass ?? '',
  ].filter(Boolean).join(' ');
  const disabled = opts.disabled ? ' disabled' : '';
  const action = opts.action ? ` data-action="${opts.action}"` : '';
  const indexHint = opts.indexLabel ? `<span class="pc-key" aria-hidden="true">${escapeHtml(opts.indexLabel)}</span>` : '';
  return `<button type="button" class="${cls}" data-card="${card}"${action} aria-label="${escapeHtml(cardAriaLabel(card, opts))}${opts.indexLabel ? ` (${escapeHtml(opts.indexLabel)})` : ''}"${disabled}>${indexHint}${cardInner(card, opts)}</button>`;
}

export function renderCardBack(opts: { size?: 'xs' | 'sm' | 'md' | 'lg'; extraClass?: string; animateClass?: string } = {}): string {
  const cls = ['pc', 'pc-back', `pc-${opts.size ?? 'sm'}`, opts.extraClass ?? '', opts.animateClass ?? ''].filter(Boolean).join(' ');
  return `<div class="${cls}" aria-hidden="true"><img src="${cardBackUrl}" alt="" draggable="false"></div>`;
}

/** Small inline suit icon for contract chips and buttons. */
export function renderSuitBadge(deckStyle: DeckStyle, trumpf: number): string {
  if (trumpf === RANK.JACK) return suitSvg('spades', 'chip-suit');
  if (trumpf >= 0 && trumpf <= 3) {
    const kind = suitGlyphKind(deckStyle, trumpf);
    return suitSvg(kind, 'chip-suit');
  }
  return '';
}
