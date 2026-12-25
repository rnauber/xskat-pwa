// XSkat PWA — port of XSkat Android 1.7 AI bidding and declarer declaration.
// Mirrors XSkat.java calc_rw (3469-3552), testnull (6115-6161),
// testgrand (3844-3907), testhand (3924-3976), calc_drueck (3995-4141).

import { BASE_VALUES, BID_VALUES, CARD_VALUES, DAMELUSCHE, IGNO, LUSCHE, NULL_VALUES, RANK, TRUMP } from './constants.ts';
import { topTrumpCard } from './cards.ts';
import { rnd } from './rng.ts';
import type { EngineState } from './types.ts';
import { nullDicht, nullSort } from './ai-play.ts';

// Keep the import list matching the declared ai-play contract; nullSort is part
// of the shared null helpers even though testNull only calls nullDicht directly.
void nullSort;

/** XSkat `calc_rw(s)` (XSkat.java:3469-3552). */
export function calcRw(state: EngineState, s: number): void {
  const cards = state.cards;
  let i: number, c: number, f: number, tr: number, bb: number, as: number, ze: number, dk: number;
  const b = [false, false, false, false];
  const t = [0, 0, 0, 0];

  state.maxrw[s] = 0;
  bb = as = ze = dk = 0;
  for (i = 0; i < 10; i++) {
    c = cards[10 * s + i];
    if ((c & 7) === RANK.JACK) {
      b[c >> 3] = true;
      bb++;
    } else {
      t[c >> 3]++;
    }
  }
  tr = 0;
  for (i = 1; i < 4; i++) {
    if (t[i] >= t[tr]) tr = i;
  }
  for (i = 0; i < 10; i++) {
    c = cards[10 * s + i];
    if ((c & 7) !== RANK.JACK && c >> 3 !== tr) {
      switch (c & 7) {
        case RANK.ACE:
          as++;
          break;
        case RANK.TEN:
          ze++;
          break;
        default:
          dk += CARD_VALUES[c & 7];
      }
    }
  }
  const total = bb + t[tr];
  if ((total === 4 && ((as === 2 && ze >= 2) || as >= 3))
    || (total === 5 && ((dk + 10 * ze >= 39)
      || (as >= 1 && ze >= 1 && dk + 10 * ze >= 11 && b[3])
      || (as >= 2 && dk + 10 * ze !== 0) || as >= 3))
    || (total === 6 && ((dk + 10 * ze >= 14) || ze + as !== 0))
    || total >= 7) {
    f = 2;
    if (b[3]) {
      while (f < 5 && b[4 - f]) f++;
    }
    state.maxrw[s] = f * BASE_VALUES[tr];
  }
  if (state.maxrw[s] === 0) testNull(state, s);
  if (state.maxrw[s] === 0
    && (((b[3] || b[2] || bb === 2) && ((b[3] && b[2] && as >= 2)
      || (total === 4 && as >= 1 && dk + 10 * ze + 11 * as >= 29)
      || (total === 5 && dk + 10 * ze + 11 * as >= 19)
      || (total === 5 && ze + as > 1)
      || (total === 6 && bb > 2)
      || (total === 6 && dk + 10 * ze >= 8)))
      || (total === 4 && bb !== 0 && as > 1)
      || (total === 5 && as > 1)
      || (total === 5 && dk + 10 * ze + 11 * as >= 32))) {
    state.maxrw[s] = 18;
  }
  if (state.maxrw[s] === 0
    && (((b[3] || b[2] || bb === 2) && total === 6)
      || (total === 4 && bb > 1 && as !== 0)
      || (total === 4 && bb !== 0 && as !== 0 && ze !== 0 && dk !== 0)
      || (total === 5 && bb !== 0 && as !== 0 && ze !== 0)
      || (total === 5 && bb !== 0 && ze !== 0 && dk > 4)
      || (total === 5 && bb !== 0 && ze > 1)
      || (total === 5 && bb > 1)
      || (total === 6 && dk + 10 * ze + 11 * as >= 8))) {
    state.maxrw[s] = 17;
  }
  // numsp == 1: strateg[s - 1]; options.strength is shared by all AI seats.
  const stg = state.options.strength;
  if (stg < 0 && rnd(state.seed, 3) < -stg) {
    if (state.maxrw[s] > 17) {
      state.maxrw[s] = 17;
    } else if (state.maxrw[s] === 17 || rnd(state.seed, 7) < -stg) {
      state.maxrw[s] = 2 * BASE_VALUES[tr];
    } else {
      state.maxrw[s] = 17;
    }
  }
}

/** XSkat `testnull(sn)` (XSkat.java:6115-6161). */
export function testNull(state: EngineState, sn: number): void {
  const cards = state.cards;
  const a = [0, 0, 0, 0];
  const l = [0, 0, 0, 0];
  const n = [0, 0, 0, 0];
  const m = [0, 0, 0, 0];
  const h = [0, 0, 0, 0];
  const s = [0, 0, 0, 0];
  const sk = [cards[30], cards[31]];
  const ufb = [0];
  const mfb = [0, 0, 0, 0];
  const sfb = [0, 0, 0, 0];

  state.naussplfb[sn] = -1;
  if (nullDicht(state, sn, true, sk, ufb, mfb, sfb)) {
    let i: number;
    for (i = 0; i < 4 && mfb[i] !== 0; i++);
    if (sn !== state.ausspl || i < 4) {
      if (sn === state.ausspl) state.naussplfb[sn] = i;
      state.maxrw[sn] = NULL_VALUES[state.revolution ? 4 : 3];
      // Upstream overwrites the above immediately (XSkat.java:6128).
      state.maxrw[sn] = NULL_VALUES[1];
      return;
    }
  }
  let f = true;
  for (let i = 0; i < 10; i++) {
    const c = cards[10 * sn + i];
    const rank = c & 7;
    a[c >> 3]++;
    if (rank > RANK.JACK) l[c >> 3]++;
    else if (rank < RANK.JACK && rank !== RANK.TEN) h[c >> 3] = 1;
    else m[c >> 3] = 1;
    if (rank === RANK.NINE) n[c >> 3] = 1;
    if (rank === RANK.SEVEN) s[c >> 3] = 1;
  }
  for (let i = 0; i < 4; i++) {
    if ((a[i] !== 0 && l[i] !== a[i] && l[i] < 2)
      || (l[i] === 1 && n[i] !== 0)
      || (l[i] !== 3 && m[i] === 0 && h[i] !== 0)
      || (a[i] > 2 && s[i] === 0)) {
      f = false;
    }
  }
  if (f) state.maxrw[sn] = NULL_VALUES[1];
}

/** XSkat `testgrand(bb, b, vh)` (XSkat.java:3844-3907). */
export function testGrand(state: EngineState, bb: number, b: boolean[], vh: boolean): number {
  let i: number, j: number, fl: number, ih: number, g3: number, g4: number;
  let as: number, ze: number, ko: number, bz: number;
  const a = [0, 0, 0, 0];
  const inhand = state.inhand;

  bz = 2;
  for (j = 0; j < 4; j++) {
    a[j] = 0;
    for (i = 0; i < 8; i++) {
      if (i >= RANK.JACK || i === RANK.TEN) continue;
      a[j] += inhand[j][i] ? 1 : 0;
    }
    if (inhand[j][RANK.TEN] && a[j] === 0) bz = 1;
  }
  if (bb === 2 && state.spieler !== state.ausspl) bz = 1;
  as = (inhand[0][RANK.ACE] ? 1 : 0) + (inhand[1][RANK.ACE] ? 1 : 0)
    + (inhand[2][RANK.ACE] ? 1 : 0) + (inhand[3][RANK.ACE] ? 1 : 0);
  ze = (inhand[0][RANK.TEN] ? 1 : 0) + (inhand[1][RANK.TEN] ? 1 : 0)
    + (inhand[2][RANK.TEN] ? 1 : 0) + (inhand[3][RANK.TEN] ? 1 : 0);
  ko = (inhand[0][RANK.KING] ? 1 : 0) + (inhand[1][RANK.KING] ? 1 : 0)
    + (inhand[2][RANK.KING] ? 1 : 0) + (inhand[3][RANK.KING] ? 1 : 0);
  if (bb === 2 && as > 2 && ze !== 0) return bz;
  if (bb !== 0 && as > 2 && ze === 4) return bz;
  if (as === 4 && ze > 3 - bb) return 2;
  if (as === 4 && ze > 2 - bb) return 1;
  if (bb <= 2 && (!b[3] || bb !== 2 || state.spieler !== state.ausspl)) return 0;
  fl = g3 = g4 = 0;
  for (i = 0; i < 4; i++) {
    ih = 0;
    for (j = 0; j < 8; j++) {
      if (j !== RANK.JACK && inhand[i][j]) ih++;
    }
    for (j = 0; j < 8; j++) {
      if (j !== RANK.JACK) {
        if (inhand[i][j]) fl++;
        else if (7 - ih > j) break;
      }
    }
    if (ih > 4 || (ih > 3 && (inhand[i][RANK.ACE] || inhand[i][RANK.TEN]))) g4 = 1;
    if (ih > 4 && (inhand[i][RANK.ACE] || inhand[i][RANK.TEN])) g3 = 1;
    if (ih > 3 && inhand[i][RANK.ACE] && inhand[i][RANK.TEN]) g3 = 1;
  }
  if (fl + bb > 5) return bz;
  if (bb === 4 && g4 !== 0) return bz;
  if (bb === 3 && (b[3] || vh) && g3 !== 0) return bz;
  return fl + bb > 4 && b[3] && !(bb + as === 5 && ze === 0 && ko === 0) ? 1 : 0;
}

/** XSkat `testhand()` (XSkat.java:3924-3976). */
export function testHand(state: EngineState): boolean {
  const spcards = state.spcards;
  const b = [false, false, false, false];
  const t = [0, 0, 0, 0];
  const p = [0, 0, 0, 0];
  const o = [0, 1, 2, 3];
  let i: number, c: number, f: number, bb: number, as: number;

  for (i = 0; i < 4; i++) {
    t[i] = p[i] = 0;
    b[i] = false;
    o[i] = i;
  }
  bb = 0;
  for (i = 0; i < 4; i++) {
    for (c = 0; c < 8; c++) state.inhand[i][c] = false;
  }
  for (i = 0; i < 10; i++) {
    c = spcards[i];
    if ((c & 7) === RANK.JACK) {
      b[c >> 3] = true;
      bb++;
    } else {
      p[c >> 3] += CARD_VALUES[c & 7];
      t[c >> 3]++;
      state.inhand[c >> 3][c & 7] = true;
    }
  }
  for (i = 1; i < 4; i++) {
    if (state.inhand[i][RANK.TEN] && !state.inhand[i][RANK.ACE] && !state.inhand[i][RANK.KING]) {
      o[i] = 0;
      o[0] = i;
      break;
    }
  }
  f = 3;
  while (f < 5 && b[4 - f] === b[3]) f++;
  state.trumpf = 0;
  while (f * BASE_VALUES[state.trumpf] < BID_VALUES[state.reizp]) state.trumpf++;
  for (i = state.trumpf + 1; i < 4; i++) {
    if (t[i] > t[state.trumpf] || (t[i] === t[state.trumpf] && p[i] <= p[state.trumpf])) {
      state.trumpf = i;
    }
  }
  if (testGrand(state, bb, b, state.spieler === state.ausspl) === 2) {
    state.trumpf = TRUMP.GRAND;
    return true;
  }
  as = 0;
  for (i = 0; i < 4; i++) {
    if (state.inhand[i][RANK.ACE] && i !== state.trumpf) as++;
  }
  return t[state.trumpf] + bb > 7 && as !== 0;
}

/** XSkat `calc_drueck()` (XSkat.java:3995-4141). */
export function calcDrueck(state: EngineState): void {
  const cards = state.cards;
  let i: number, j: number, c: number, f: number, bb: number, n: number, sp: number, tr: number;
  let x: boolean;
  const b = [false, false, false, false];
  const t = [0, 0, 0, 0];
  const p = [0, 0, 0, 0];
  const o = [0, 1, 2, 3];
  const savecards = new Array<number>(32).fill(0);

  const comp = state.spieler !== 0;
  if (comp) {
    const mr = state.maxrw[state.spieler];
    if (mr === NULL_VALUES[0] || mr === NULL_VALUES[1] || mr === NULL_VALUES[2]
      || mr === NULL_VALUES[3] || mr === NULL_VALUES[4]) {
      state.trumpf = TRUMP.NULL;
      if (mr !== NULL_VALUES[0] && mr !== NULL_VALUES[2]) state.handsp = true;
      if (mr >= NULL_VALUES[3]) state.ouveang = true;
      if (mr === NULL_VALUES[4]) state.revolang = true;
      state.gedr = 2;
      return;
    }
    if (testHand(state)) {
      state.gedr = 2;
      state.handsp = true;
      return;
    }
  } else {
    for (i = 0; i < 32; i++) savecards[i] = cards[i];
  }
  for (i = 0; i < 4; i++) {
    b[i] = false;
    t[i] = p[i] = 0;
  }
  bb = 0;
  for (i = 0; i < 4; i++) {
    for (c = 0; c < 8; c++) state.inhand[i][c] = false;
  }
  for (i = 0; i < 12; i++) {
    c = state.spcards[i];
    if ((c & 7) === RANK.JACK) {
      b[c >> 3] = true;
      bb++;
    } else {
      p[c >> 3] += CARD_VALUES[c & 7];
      t[c >> 3]++;
      state.inhand[c >> 3][c & 7] = true;
    }
  }
  f = 2;
  while (f < 5 && b[4 - f] === b[3]) f++;
  state.trumpf = 0;
  if (comp) {
    while (f * BASE_VALUES[state.trumpf] < BID_VALUES[state.reizp]) state.trumpf++;
  }
  for (i = state.trumpf + 1; i < 4; i++) {
    if (t[i] > t[state.trumpf] || (t[i] === t[state.trumpf] && p[i] <= p[state.trumpf])) {
      state.trumpf = i;
    }
  }
  tr = t[state.trumpf];

  const truempfe = (): void => {
    for (let sc = 0; sc < 2; sc++) {
      if ((cards[30 + sc] & 7) === RANK.JACK || cards[30 + sc] >> 3 === state.trumpf) {
        for (let hi = 0; hi < 10; hi++) {
          const card = cards[10 * state.spieler + hi];
          if ((card & 7) !== RANK.JACK && card >> 3 !== state.trumpf) {
            const skatCard = cards[30 + sc];
            cards[30 + sc] = card;
            cards[10 * state.spieler + hi] = skatCard;
            break;
          }
        }
      }
    }
  };

  const drueck = (suit: number, count: number, pts: number[]): void => {
    for (let ri = state.trumpf !== TRUMP.RAMSCH ? 1 : 0; ri < 8 && count !== 0 && state.gedr < 2; ri++) {
      if (state.inhand[suit][ri]) {
        state.inhand[suit][ri] = false;
        pts[suit] -= CARD_VALUES[ri];
        const cardId = (suit << 3) + ri;
        if (state.gedr === 0 && cards[31] === cardId) {
          const tc = cards[30];
          cards[30] = cards[31];
          cards[31] = tc;
        } else {
          for (let hj = 0; hj < 10; hj++) {
            if (cards[state.spieler * 10 + hj] === cardId) {
              const tc = cards[30 + state.gedr];
              cards[30 + state.gedr] = cards[10 * state.spieler + hj];
              cards[10 * state.spieler + hj] = tc;
              break;
            }
          }
        }
        state.gedr++;
        count--;
      }
    }
  };

  const druecken = (
    wasX: boolean,
    pts: number[],
    cnts: number[],
    T: number,
    N: number,
    C1: number,
    C2: number,
  ): boolean => {
    for (let si = 0; wasX && si < 4; si++) {
      let C = (C1 < 0 ? state.inhanddl[si][C1 + 3] : state.inhand[si][C1])
        && (C2 < 0 ? state.inhanddl[si][C2 + 3] : state.inhand[si][C2]);
      if (C1 === IGNO && C2 === IGNO) C = pts[si] === 0;
      if (si !== state.trumpf && cnts[si] === T && C) {
        drueck(si, N, pts);
        cnts[si] -= N;
        wasX = false;
        break;
      }
    }
    return wasX;
  };

  truempfe();
  for (i = 0; i < 4; i++) {
    state.inhanddl[i][LUSCHE + 3] = state.inhand[i][RANK.SEVEN] || state.inhand[i][RANK.EIGHT]
      || state.inhand[i][RANK.NINE];
    state.inhanddl[i][DAMELUSCHE + 3] = state.inhand[i][RANK.QUEEN]
      || state.inhanddl[i][LUSCHE + 3];
    state.inhanddl[i][IGNO + 3] = true;
  }
  do {
    x = true;
    if (state.gedr === 0) {
      x = druecken(x, p, t, 1, 1, RANK.TEN, IGNO);
      x = druecken(x, p, t, 2, 1, RANK.TEN, DAMELUSCHE);
      x = druecken(x, p, t, 1, 1, RANK.KING, IGNO);
      x = druecken(x, p, t, 2, 2, RANK.KING, RANK.QUEEN);
      x = druecken(x, p, t, 1, 1, RANK.QUEEN, IGNO);
      x = druecken(x, p, t, 2, 2, RANK.KING, LUSCHE);
      x = druecken(x, p, t, 2, 2, RANK.QUEEN, LUSCHE);
      x = druecken(x, p, t, 2, 2, RANK.TEN, RANK.KING);
      x = druecken(x, p, t, 1, 1, IGNO, IGNO);
      x = druecken(x, p, t, 2, 2, IGNO, IGNO);
      x = druecken(x, p, t, 2, 1, RANK.ACE, RANK.KING);
      x = druecken(x, p, t, 2, 1, RANK.ACE, RANK.QUEEN);
      x = druecken(x, p, t, 2, 1, RANK.ACE, LUSCHE);
    } else {
      x = druecken(x, p, t, 1, 1, RANK.TEN, IGNO);
      x = druecken(x, p, t, 2, 1, RANK.TEN, DAMELUSCHE);
      x = druecken(x, p, t, 1, 1, RANK.KING, IGNO);
      x = druecken(x, p, t, 1, 1, RANK.QUEEN, IGNO);
      x = druecken(x, p, t, 1, 1, IGNO, IGNO);
      x = druecken(x, p, t, 2, 1, RANK.KING, LUSCHE);
      x = druecken(x, p, t, 2, 1, RANK.QUEEN, LUSCHE);
      x = druecken(x, p, t, 2, 1, RANK.KING, RANK.QUEEN);
      x = druecken(x, p, t, 2, 1, IGNO, IGNO);
      x = druecken(x, p, t, 2, 1, RANK.ACE, RANK.KING);
      x = druecken(x, p, t, 2, 1, RANK.ACE, RANK.QUEEN);
      x = druecken(x, p, t, 2, 1, RANK.ACE, LUSCHE);
      x = druecken(x, p, t, 2, 1, RANK.TEN, RANK.KING);
    }
  } while (state.gedr < 2 && !x);

  for (i = 0; i < 4; i++) o[i] = i;
  for (i = 0; i < 4; i++) {
    for (j = i + 1; j < 4; j++) {
      if (p[o[i]] > p[o[j]]) {
        const to = o[i];
        o[i] = o[j];
        o[j] = to;
      }
    }
  }
  for (n = 3; n < 8 && state.gedr < 2; n++) {
    for (j = 0; j < 4 && state.gedr < 2; j++) {
      i = o[j];
      if (t[i] === n && i !== state.trumpf) {
        if (state.inhand[i][RANK.ACE]) {
          if (!state.inhand[i][RANK.TEN]) drueck(i, 2, p);
        } else {
          drueck(i, 2, p);
        }
      }
    }
  }
  if (testGrand(state, bb, b, state.spieler === state.ausspl) !== 0) {
    state.trumpf = TRUMP.GRAND;
  }
  if (state.spitzezaehlt !== 0
    && ((state.trumpf < 4 && state.inhand[state.trumpf][RANK.SEVEN]
      && ((tr + bb >= 7 && (bb > 1 || !b[0])) || (tr + bb === 6 && bb >= 4)))
      || (state.trumpf === 4 && b[0] && b[3] && bb === 3 && state.spieler === state.ausspl))) {
    sp = topTrumpCard(state.trumpf);
    if (cards[30] !== sp && cards[31] !== sp) {
      state.spitzeang = true;
    }
  }
  if (comp) {
    state.gespcd[cards[30]] = 1;
    state.gespcd[cards[31]] = 1;
  } else {
    state.hintcard[0] = cards[30];
    state.hintcard[1] = cards[31];
    for (i = 0; i < 32; i++) cards[i] = savecards[i];
  }
}
