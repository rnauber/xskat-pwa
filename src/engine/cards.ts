import { CARD_VALUES, RANK } from './constants.ts';

export type Card = number;

export function cardSuit(card: Card): number {
  return card >> 3;
}

export function cardRank(card: Card): number {
  return card & 7;
}

export function makeCard(suit: number, rank: number): Card {
  return (suit << 3) | rank;
}

export function cardPoints(card: Card): number {
  if (card < 0) return 0;
  return CARD_VALUES[cardRank(card)];
}

export function isJack(card: Card): boolean {
  return card >= 0 && cardRank(card) === RANK.JACK;
}

export function isTrumpCard(card: Card, trumpf: number): boolean {
  if (card < 0 || trumpf < 0 || trumpf > 3) return false;
  return cardRank(card) === RANK.JACK || cardSuit(card) === trumpf;
}

/** XSkat's `higher(c1, c2)` (XSkat.java:4419-4449). c2 < 0 counts as lower. */
export function higher(c1: Card, c2: Card, trumpf: number): boolean {
  if (c2 === -1) return true;
  const f1 = c1 >> 3;
  const w1 = c1 & 7;
  const f2 = c2 >> 3;
  const w2 = c2 & 7;
  if (trumpf === -1) {
    if (f1 === f2) {
      if (w1 === RANK.TEN) return w2 > RANK.JACK;
      if (w2 === RANK.TEN) return w1 <= RANK.JACK;
      return w1 < w2;
    }
    return true;
  }
  if (w1 === RANK.JACK) {
    if (w2 === RANK.JACK) return f1 > f2;
    return true;
  }
  if (w2 === RANK.JACK) return false;
  if (f1 === f2) return w1 < w2;
  return f2 !== trumpf;
}

/** Exact XSkat `lower(c1,c2,n)` sort comparator (XSkat.java:3359-3398). n!=0 means Null/sequential table sort. */
export function lowerCard(c1: Card, c2: Card, n: number, trumpf: number, sortw: number[]): boolean {
  if (c1 < 0) return true;
  if (c2 < 0) return false;
  const f1 = c1 >> 3;
  const f2 = c2 >> 3;
  const w1 = c1 & 7;
  const w2 = c2 & 7;
  if (n !== 0) {
    if (sortw[f1] < sortw[f2]) return true;
    if (sortw[f1] > sortw[f2]) return false;
    if (w1 === RANK.TEN) return w2 <= RANK.JACK;
    if (w2 === RANK.TEN) return w1 > RANK.JACK;
    return w1 > w2;
  }
  if (w2 === RANK.JACK) {
    if (w1 !== RANK.JACK) return true;
    return f1 < f2;
  }
  if (w1 === RANK.JACK) return false;
  if (f2 === trumpf && f1 !== trumpf) return true;
  if (f1 === trumpf && f2 !== trumpf) return false;
  if (sortw[f1] < sortw[f2]) return true;
  if (sortw[f1] > sortw[f2]) return false;
  return w1 > w2;
}

/** Top trump card used for a suit game or Grand. */
export function topTrumpCard(trumpf: number): Card {
  // NOTE: XSkat Android 1.7 uses the Diamond Jack (card id 4) for Grand Spitze checks.
  // This is an upstream encoding bug; the PWA deliberately uses the Club Jack.
  return trumpf === 4 ? makeCard(3, RANK.JACK) : makeCard(trumpf, RANK.SEVEN);
}
