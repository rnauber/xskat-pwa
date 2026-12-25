// XSkat PWA — play AI port of XSkat.java (4922-6982, excluding revolutiondist
// and comp_sramsch). State uses XSkat field names; numsp is always 1.

import type { EngineState } from './types.ts';
import { RANK, CARD_VALUES, NULL_VALUES, RSWERT, GGDMW } from './constants.ts';
import { higher, topTrumpCard } from './cards.ts';
import { rnd } from './rng.ts';

const AS = RANK.ACE;
const ZEHN = RANK.TEN;
const KOENIG = RANK.KING;
const DAME = RANK.QUEEN;
const BUBE = RANK.JACK;
const NEUN = RANK.NINE;
const ACHT = RANK.EIGHT;
const SIEBEN = RANK.SEVEN;

function left(s: number): number {
  return (s + 1) % 3;
}

function right(s: number): number {
  return (s + 2) % 3;
}

function calcInhand(state: EngineState, sn: number): void {
  for (let i = 0; i < 4; i++) {
    for (let c = 0; c < 8; c++) state.inhand[i][c] = false;
  }
  for (let i = 0; i < 10; i++) {
    const c = state.cards[10 * sn + i];
    if (c >= 0) state.inhand[c >> 3][c & 7] = true;
  }
}

// ---------------------------------------------------------------------------
// Null helpers (placed early; also used by bidding/declaration).
// ---------------------------------------------------------------------------

function kleinerW(w1: number, w2: number): boolean {
  if (w1 === ZEHN) return w2 <= BUBE;
  if (w2 === ZEHN) return w1 > BUBE;
  return w1 > w2;
}

export function nullSort(ranks: number[], count: number): void {
  let swp: boolean;
  do {
    swp = false;
    for (let i = 0; i < count - 1; i++) {
      if (kleinerW(ranks[i + 1], ranks[i])) {
        const h = ranks[i];
        ranks[i] = ranks[i + 1];
        ranks[i + 1] = h;
        swp = true;
      }
    }
  } while (swp);
}

export function nullDicht(
  state: EngineState,
  sn: number,
  hand: boolean,
  skat: number[],
  ufb: number[],
  mfb: number[],
  sfb: number[],
): boolean {
  const sp = new Array<number>(8).fill(0);
  const ns = new Array<number>(8).fill(0);
  const sfbc = [0, 0, 0, 0];

  for (let fb = 0; fb < 4; fb++) {
    let spc = 0;
    let nsc = 0;
    for (let i = 0; i < (hand ? 32 : 30); i++) {
      const c = i >= 30 ? skat[i - 30] : state.cards[i];
      if (c !== -1 && (c >> 3) === fb) {
        if (sn * 10 <= i && i <= sn * 10 + 9) sp[spc++] = c & 7;
        else ns[nsc++] = c & 7;
      }
    }
    let el = fb;
    sfbc[el] = spc;
    for (let i = 0; i < fb; i++) {
      if (sfbc[el] < sfbc[sfb[i]]) {
        const h = el;
        el = sfb[i];
        sfb[i] = h;
      }
    }
    sfb[fb] = el;
    if (spc !== 0) {
      if (nsc !== 0) {
        nullSort(sp, spc);
        nullSort(ns, nsc);
        const cnt = Math.min(nsc, spc);
        for (let i = 0; i < cnt; i++) {
          if (kleinerW(ns[i], sp[i])) {
            ufb[0] = fb;
            return false;
          }
        }
        if (nsc < 3 && hand) mfb[fb] = 1;
        else if (spc > 1 && nsc > 1) {
          mfb[fb] = 0;
          for (let i = 1; i < cnt; i++) {
            if (kleinerW(ns[i - 1], sp[i])) {
              mfb[fb] = 1;
              break;
            }
          }
        } else mfb[fb] = 0;
      } else mfb[fb] = 1;
    } else mfb[fb] = 2;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Possibilities and high-card bookkeeping.
// ---------------------------------------------------------------------------

export function calcPoss(state: EngineState, s: number): void {
  state.possc = 0;
  for (let i = 0; i < 10; i++) {
    const c = state.cards[s * 10 + i];
    if (c >= 0) {
      let j = 0;
      for (; j < state.possc && c > state.cards[state.possi[j]]; j++);
      for (let k = state.possc; k > j; k--) state.possi[k] = state.possi[k - 1];
      state.possi[j] = s * 10 + i;
      state.possc++;
    }
  }
  if (state.vmh !== 0) {
    let f1 = state.stcd[0] >> 3;
    const w1 = state.stcd[0] & 7;
    if (state.trumpf !== -1 && w1 === BUBE) f1 = state.trumpf;
    let i = 0;
    let j = 0;
    do {
      let f2 = state.cards[state.possi[i]] >> 3;
      const w2 = state.cards[state.possi[i]] & 7;
      if (state.trumpf !== -1 && w2 === BUBE) f2 = state.trumpf;
      if (f1 === f2) state.possi[j++] = state.possi[i];
    } while (++i < state.possc);
    if (j !== 0) state.possc = j;
    else state.hatnfb[s][Math.min(f1, 4)] = 1;
  }
}

function cHigh(state: EngineState, f: number, h: number[]): void {
  for (let i = 0; i < 5; i++) h[i] = -1;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      if (j === BUBE) j++;
      if (state.gespcd[(i << 3) | j] < f) {
        h[i] = (i << 3) | j;
        break;
      }
    }
  }
  for (let i = 3; i >= 0; i--) {
    if (state.gespcd[(i << 3) | BUBE] < f) {
      h[state.trumpf] = (i << 3) | BUBE;
      break;
    }
  }
}

function calcHigh(state: EngineState, f: number, s: number): void {
  cHigh(state, f, state.high);
  if (s === 0) return;
  const gespsav = new Array<number>(32);
  for (let i = 0; i < 32; i++) gespsav[i] = state.gespcd[i];
  for (let i = 0; i < 5; i++) {
    if (state.high[i] >= 0) state.gespcd[state.high[i]] = 2;
  }
  cHigh(state, f, state.shigh);
  for (let i = 0; i < 32; i++) state.gespcd[i] = gespsav[i];
}

function zweihoechste(state: EngineState, ci: number): boolean {
  let cj = ci;
  calcHigh(state, 1, 1);
  if (ci !== state.high[state.trumpf]) return false;
  for (let i = 0; i < state.possc; i++) {
    cj = state.cards[state.possi[i]];
    if (cj === state.shigh[state.trumpf]) break;
  }
  let tr = 0;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if ((c >> 3) === state.trumpf || (c & 7) === BUBE) tr++;
  }
  let trdr: number;
  if (state.trumpf < 4) trdr = 7 - state.gespfb[state.trumpf];
  else trdr = 0;
  for (let i = 0; i < 4; i++) {
    if (state.gespcd[(i << 3) | BUBE] === 0) trdr++;
  }
  return ci !== cj && cj === state.shigh[state.trumpf] && trdr - tr <= 1;
}

// ---------------------------------------------------------------------------
// Suit / Grand play helpers.
// ---------------------------------------------------------------------------

function ignorieren(state: EngineState): boolean {
  const k = new Array<number>(8).fill(0);
  const mi = right(state.ausspl);
  const fb = state.stcd[0] >> 3;
  if (
    (state.stcd[0] & 7) === BUBE ||
    fb === state.trumpf ||
    CARD_VALUES[state.stcd[0] & 7] !== 0 ||
    state.hatnfb[mi][fb] === 1
  )
    return false;
  let ih = 0;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if ((c >> 3) === fb) {
      ih++;
      k[c & 7] = 1;
    }
  }
  k[BUBE] = k[NEUN];
  k[NEUN] = k[ACHT];
  k[ACHT] = k[SIEBEN];
  if (ih >= 2) {
    let i = AS;
    for (; i <= NEUN && k[i] === 0; i++) {
      if (state.gespcd[(fb << 3) | i] !== 2) return false;
    }
    for (i++; i <= ACHT && k[i] === 0; i++) {
      if (state.gespcd[(fb << 3) | i] !== 2) break;
    }
    if (k[i] !== 0) return false;
  }
  if (state.stich > 7) {
    for (let i = 0; i < state.possc; i++) {
      const c = state.cards[state.possi[i]];
      if ((c >> 3) === fb && (c & 7) !== BUBE) {
        if (!higher(state.stcd[0], c, state.trumpf)) return false;
      }
    }
  }
  return ih < 3;
}

function genugdrin(state: EngineState): boolean {
  const lead = state.cards[state.possi[0]];
  return (
    ((state.stcd[0] >> 3) === (lead >> 3) && (lead & 7) !== BUBE) ||
    (state.trumpf !== 4 &&
      CARD_VALUES[state.stcd[0] & 7] + CARD_VALUES[state.stcd[1] & 7] > 0) ||
    CARD_VALUES[state.stcd[0] & 7] + CARD_VALUES[state.stcd[1] & 7] >
      3 + rnd(state.seed, 1)
  );
}

function gewinnstich(state: EngineState, f: number): boolean {
  const s = f !== 0 ? state.astsum : state.gstsum;
  let sf = 0;
  if (f !== 0) {
    if (state.schnang || state.spitzeang || state.stich < 6 || s > 60) return false;
  } else {
    if (s > 59) return false;
    if (s < 30) {
      let su =
        CARD_VALUES[state.prot2.skat[0][0] & 7] +
        CARD_VALUES[state.prot2.skat[0][1] & 7] +
        CARD_VALUES[state.stcd[0] & 7] +
        CARD_VALUES[state.stcd[1] & 7];
      for (let i = 0; i < 30; i++) {
        if (state.cards[i] >= 0) su += CARD_VALUES[state.cards[i] & 7];
      }
      if (su + s < 60) sf = 1;
    }
  }
  const p = !higher(state.stcd[0], state.stcd[1], state.trumpf);
  const g = f === 0 && (state.spieler === state.ausspl) !== !p;
  for (let i = 0; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    if (!higher(state.stcd[p ? 1 : 0], ci, state.trumpf) || g) {
      if (
        s +
          CARD_VALUES[ci & 7] +
          CARD_VALUES[state.stcd[0] & 7] +
          CARD_VALUES[state.stcd[1] & 7] >
        59 + f
      ) {
        state.playcd = i;
        return true;
      }
      if (
        sf !== 0 &&
        s +
          CARD_VALUES[ci & 7] +
          CARD_VALUES[state.stcd[0] & 7] +
          CARD_VALUES[state.stcd[1] & 7] >
          30
      ) {
        state.playcd = i;
        return true;
      }
    }
  }
  return false;
}

function uebernehmen(state: EngineState, p: number, h: number, n: number): boolean {
  let i: number;
  let j: number;
  let ci: number;
  let cj: number;
  let wi: number;
  let wj: number;
  let fb: number;

  const is = (state.ausspl + state.vmh) % 3 === state.spieler;
  if (
    is &&
    state.vmh === 1 &&
    state.hatnfb[left(state.spieler)][state.trumpf] === 0 &&
    ((state.stcd[0] >> 3) === state.trumpf ||
      (state.stcd[0] & 7) === BUBE ||
      state.hatnfb[left(state.spieler)][state.stcd[0] >> 3] !== 0)
  )
    h = 0;
  j = 0;
  calcInhand(state, (state.ausspl + state.vmh) % 3);
  for (i = 0; i < state.possc; i++) {
    ci = state.cards[state.possi[i]];
    if (!higher(state.stcd[p], ci, state.trumpf)) {
      if (j !== 0) {
        cj = state.cards[state.possi[j - 1]];
        wi = CARD_VALUES[ci & 7];
        wj = CARD_VALUES[cj & 7];
        if (is) {
          if (h !== 0) {
            calcHigh(state, 1, 1);
            fb = wj === 2 ? state.trumpf : cj >> 3;
            if (
              cj === state.high[fb] &&
              state.shigh[fb] >= 0 &&
              !state.inhand[state.shigh[fb] >> 3][state.shigh[fb] & 7]
            ) {
              j = i + 1;
              continue;
            }
            fb = wi === 2 ? state.trumpf : ci >> 3;
            if (
              ci === state.high[fb] &&
              state.shigh[fb] >= 0 &&
              !state.inhand[state.shigh[fb] >> 3][state.shigh[fb] & 7]
            )
              continue;
          }
        }
        if (wi === 10) wi = 12 - h * 2;
        if (wj === 10) wj = 12 - h * 2;
        if (wi === 2 && wj === 2) {
          if (state.trumpf === 4 && is) {
            wi = ci >> 3;
            wj = cj >> 3;
          } else {
            wi = cj >> 3;
            wj = ci >> 3;
          }
        } else {
          if (wi === 2) wi = 5 - h * 6;
          if (wj === 2) wj = 5 - h * 6;
        }
        if (is) {
          if (h === 0 && zweihoechste(state, ci)) j = i + 1;
          else {
            if (n !== 0) {
              if ((wi === 4 && (ci >> 3) !== state.trumpf) || wi === 10) wi = -1;
              if ((wj === 4 && (cj >> 3) !== state.trumpf) || wj === 10) wj = -1;
            }
            if ((h !== 0 || !zweihoechste(state, cj)) && (wi < wj) !== (h !== 0))
              j = i + 1;
          }
        } else {
          if ((wi < wj) !== (h !== 0)) j = i + 1;
        }
      } else j = i + 1;
    }
  }
  if (j !== 0) {
    cj = state.cards[state.possi[j - 1]];
    wj = CARD_VALUES[cj & 7];
    if (
      is &&
      state.vmh === 1 &&
      wj > 4 &&
      state.hatnfb[left(state.spieler)][state.trumpf] === 0 &&
      ((state.stcd[0] >> 3) === state.trumpf ||
        (wj === 10 &&
          state.gespcd[(cj & 0x18) | AS] === 0 &&
          !state.inhand[cj >> 3][AS]) ||
        (state.stcd[0] & 7) === BUBE ||
        state.hatnfb[left(state.spieler)][state.stcd[0] >> 3] !== 0)
    )
      j = 0;
    else if (
      h === 0 &&
      wj === 10 &&
      state.gespcd[(cj & 0x18) | AS] < (is ? 0 : 1) + 1
    )
      j = 0;
    else state.playcd = j - 1;
  }
  return j !== 0;
}

function schmieren(state: EngineState): void {
  let j = 0;
  const aw = [11, 11, 11, 11];
  calcHigh(state, 2, 0);
  if (state.vmh !== 2) {
    for (let i = 0; i < 4; i++) {
      if (
        !(i === state.trumpf && state.high[i] !== ((i << 3) | AS) && state.possc < 3) &&
        state.hatnfb[state.spieler][i] === 0
      )
        aw[i] = 2;
    }
  }
  for (let i = 1; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    const cj = state.cards[state.possi[j]];
    let wi = CARD_VALUES[ci & 7];
    let wj = CARD_VALUES[cj & 7];
    if (wi === 2) wi = -2;
    else if ((ci >> 3) === state.trumpf && (cj >> 3) !== state.trumpf) wi = 1;
    else if (wi === 11) wi = aw[ci >> 3];
    if (wj === 2) wj = -2;
    else if ((cj >> 3) === state.trumpf && (ci >> 3) !== state.trumpf) wj = 1;
    else if (wj === 11) wj = aw[cj >> 3];
    if (wi > wj || (state.vmh === 2 && wi === wj && wi === 0 && (ci & 7) > (cj & 7)))
      j = i;
  }
  state.playcd = j;
}

function einstechen(state: EngineState): boolean {
  if (CARD_VALUES[state.stcd[0] & 7] === 0 || !uebernehmen(state, 0, 0, 0)) return false;
  const ci = state.cards[state.possi[state.playcd]];
  if ((ci & 7) <= ZEHN || (ci & 7) === BUBE) return false;
  return (ci >> 3) === state.trumpf;
}

function niedrighoch(state: EngineState, f: number): number {
  const gespsav = new Array<number>(32);
  for (let i = 0; i < 32; i++) gespsav[i] = state.gespcd[i];
  let ok = 0;
  let j = 0;
  do {
    calcHigh(state, 1, 0);
    if (ok !== 0) ok = 2;
    for (let i = 0; i < state.possc; i++) {
      if (state.cards[state.possi[i]] === state.high[f]) {
        j++;
        if (f !== state.trumpf || j < 3) {
          ok = 1;
          state.playcd = i;
          state.gespcd[state.cards[state.possi[i]]] = 2;
        }
      }
    }
  } while (ok === 1);
  for (let i = 0; i < 32; i++) state.gespcd[i] = gespsav[i];
  return ok;
}

function ueberdoerfer(state: EngineState): boolean {
  if (
    (state.trumpf === 4 &&
      (state.hatnfb[left(state.spieler)][state.trumpf] === 0 ||
        state.hatnfb[right(state.spieler)][state.trumpf] === 0)) ||
    state.sptruempfe > 4
  )
    return false;
  calcHigh(state, 1, 0);
  for (let i = 0; i < state.possc; i++) {
    for (let j = 0; j < 4; j++) {
      if (j !== state.trumpf && state.cards[state.possi[i]] === state.high[j]) {
        state.playcd = i;
        return true;
      }
    }
  }
  return false;
}

function bubeausspielen(state: EngineState): boolean {
  let c = -1;
  calcInhand(state, state.spieler);
  if (state.inhand[3][BUBE] && state.inhand[2][BUBE] && state.inhand[1][BUBE]) {
    c = rnd(state.seed, 1) > 0 ? 1 : rnd(state.seed, 1) > 0 ? 2 : 3;
  } else if (state.inhand[3][BUBE] && state.inhand[2][BUBE]) {
    c = rnd(state.seed, 1) > 0 ? 3 : 2;
  } else if (state.inhand[3][BUBE] && state.inhand[1][BUBE]) {
    c = rnd(state.seed, 7) > 0 ? 3 : 1;
  } else if (state.inhand[2][BUBE] && state.inhand[1][BUBE]) {
    c = rnd(state.seed, 1) > 0 ? 2 : 1;
  }
  if (c >= 0) {
    c = (c << 3) | BUBE;
    for (let i = 0; i < state.possc; i++) {
      if (state.cards[state.possi[i]] === c) {
        state.playcd = i;
        return true;
      }
    }
  }
  return false;
}

function trumpfausspielen(state: EngineState): boolean {
  const g1 = left(state.spieler);
  const g2 = right(state.spieler);
  if (state.hatnfb[g1][state.trumpf] === 0 || state.hatnfb[g2][state.trumpf] === 0) {
    if (state.trumpf !== 4 && bubeausspielen(state)) return true;
    if (niedrighoch(state, state.trumpf) !== 0) return true;
  }
  if (
    state.trumpf === 4 &&
    state.hatnfb[g1][state.trumpf] !== 0 &&
    state.hatnfb[g2][state.trumpf] !== 0
  ) {
    return false;
  }
  calcHigh(state, 1, 0);
  let tr = 0;
  let wj = 0;
  let j = -1;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if ((c >> 3) === state.trumpf || (c & 7) === BUBE) tr++;
  }
  let trdr = state.trumpf < 4 ? 7 - state.gespfb[state.trumpf] : 0;
  for (let i = 0; i < 4; i++) {
    if (state.gespcd[(i << 3) | BUBE] === 0) trdr++;
  }
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if ((c >> 3) === state.trumpf || (c & 7) === BUBE) {
      let wi = CARD_VALUES[c & 7];
      if (wi === 2 && trdr - tr !== 1) wi = -1;
      if (j < 0 || wi < wj) {
        j = i;
        wj = wi;
      }
    }
  }
  let k = state.possc;
  if (state.trumpf < 4) {
    trdr = 7 - state.gespfb[state.trumpf];
    if (
      wj !== -1 &&
      (state.hatnfb[g1][state.trumpf] !== 0 ||
        state.hatnfb[g2][state.trumpf] !== 0)
    ) {
      calcInhand(state, state.spieler);
      for (let i = SIEBEN; i >= DAME; i--) {
        if (i === BUBE) continue;
        if (state.gespcd[(state.trumpf << 3) | i] === 0 && !state.inhand[state.trumpf][i]) {
          for (; i >= KOENIG; i--) {
            if (i === BUBE) continue;
            if (state.inhand[state.trumpf][i]) {
              for (k = 0; k < state.possc; k++) {
                if (state.cards[state.possi[k]] === ((state.trumpf << 3) | i)) break;
              }
              break;
            }
          }
          break;
        }
      }
    }
  } else trdr = 0;
  for (let i = 0; i < 4; i++) {
    if (state.gespcd[(i << 3) | BUBE] === 0) trdr++;
  }
  if (
    (tr > 2 && (state.trumpf !== 4 || trdr - tr !== 0)) ||
    (tr > 1 && trdr - tr !== 0 && trdr - tr <= 2)
  ) {
    state.playcd =
      k !== state.possc &&
      (trdr - tr === 2 || CARD_VALUES[state.cards[state.possi[k]] & 7] === 0)
        ? k
        : j;
    return true;
  }
  for (let i = 0; i < state.possc; i++) {
    for (let jj = 0; jj < 4; jj++) {
      if (
        jj !== state.trumpf &&
        state.cards[state.possi[i]] === state.high[jj]
      ) {
        if ((state.cards[state.possi[i]] & 7) === AS) state.playcd = i;
        else niedrighoch(state, jj);
        return true;
      }
    }
  }
  return false;
}

function hochausspielen(state: EngineState): boolean {
  calcHigh(state, 2, 0);
  for (let k = 0; k < 5; k++) {
    const j = k !== 0 ? k - 1 : state.trumpf;
    for (let i = 0; i < state.possc; i++) {
      if (
        state.cards[state.possi[i]] === state.high[j] &&
        (j !== state.trumpf || state.stich > 6) &&
        (state.hatnfb[state.spieler][j] === 0 || state.stich > 7)
      ) {
        state.playcd = i;
        return true;
      }
    }
  }
  return false;
}

function zehnblank(state: EngineState, ci: number): boolean {
  const f = ci >> 3;
  let n = 0;
  let z = 0;
  let a = 0;
  for (let i = 0; i < state.possc; i++) {
    const cj = state.cards[state.possi[i]];
    if ((cj & 7) !== BUBE && (cj >> 3) === f) {
      n++;
      if ((cj & 7) === ZEHN) z = 1;
      else if ((cj & 7) === AS) a = 1;
    }
  }
  return z !== 0 && a === 0 && n === 2 && state.hatnfb[state.spieler][f] === 0;
}

function schenke(state: EngineState): void {
  const ih = [0, 0, 0, 0];
  const ze = [0, 0, 0, 0];
  const ko = [0, 0, 0, 0];
  const da = [0, 0, 0, 0];
  const ne = [0, 0, 0, 0];

  if (state.vmh === 0 && state.trumpf === 4) {
    for (let i = 0; i < state.possc; i++) {
      const ci = state.cards[state.possi[i]];
      if ((ci & 7) !== BUBE) ih[ci >> 3]++;
      if ((ci & 7) === ZEHN) ze[ci >> 3] = 1;
      else if ((ci & 7) === KOENIG) ko[ci >> 3] = 1;
      else if ((ci & 7) === DAME) da[ci >> 3] = 1;
      else if ((ci & 7) === NEUN) ne[ci >> 3] = 1;
    }
  }
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    const cj = state.cards[state.possi[j]];
    const iw = ci & 7;
    const jw = cj & 7;
    let wi = CARD_VALUES[iw];
    let wj = CARD_VALUES[jw];
    if (wi === 2) wi = 5;
    if (wj === 2) wj = 5;
    if (wi === 5 && wj === 5) {
      wi = ci >> 3;
      wj = cj >> 3;
    } else {
      if (
        wi === 0 &&
        state.gespcd[(ci & ~7) | AS] === 0 &&
        zehnblank(state, ci) &&
        state.stich <= 6
      )
        wi += 4;
      if (
        wj === 0 &&
        state.gespcd[(cj & ~7) | AS] === 0 &&
        zehnblank(state, cj) &&
        state.stich <= 6
      )
        wj += 4;
    }
    if ((ci & 7) === BUBE || (ci >> 3) === state.trumpf) wi += 5;
    if ((cj & 7) === BUBE || (cj >> 3) === state.trumpf) wj += 5;
    if (
      wi < wj ||
      (wi === wj &&
        (((state.vmh !== 0 || state.trumpf !== 4) &&
          iw >= NEUN &&
          jw >= NEUN &&
          iw > jw) ||
          (state.vmh === 0 && state.trumpf === 4 && ih[ci >> 3] > ih[cj >> 3])))
    )
      j = i;
  }
  if (state.vmh === 0 && state.trumpf === 4) {
    for (let i = 1; i < state.possc; i++) {
      const ci = state.cards[state.possi[i]];
      const cj = state.cards[state.possi[j]];
      const iw = ci & 7;
      const jw = cj & 7;
      const wi = CARD_VALUES[iw];
      const wj = CARD_VALUES[jw];
      if (
        (ci >> 3) === (cj >> 3) &&
        ze[ci >> 3] !== 0 &&
        ko[ci >> 3] !== 0 &&
        ih[ci >> 3] > 2
      ) {
        if (
          ((wi === 4 && da[ci >> 3] === 0 && ne[ci >> 3] === 0) ||
            (wi === 3 && ne[ci >> 3] === 0) ||
            iw === NEUN) &&
          wj === 0
        )
          j = i;
      }
    }
  }
  state.playcd = j;
}

function fabwerfen(state: EngineState): boolean {
  let fb = state.stcd[0] >> 3;
  if (
    state.hatnfb[state.spieler][fb] === 0 ||
    (state.vmh === 2 &&
      CARD_VALUES[state.stcd[0] & 7] + CARD_VALUES[state.stcd[1] & 7] > 4) ||
    (state.vmh === 1 && CARD_VALUES[state.stcd[0] & 7] > 0)
  )
    return false;
  const n = [0, 0, 0, 0];
  for (let i = 0; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    if ((ci & 7) !== BUBE && (ci >> 3) !== state.trumpf) n[ci >> 3]++;
  }
  calcHigh(state, 1, 0);
  for (let i = 0; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    fb = ci >> 3;
    if (
      (ci & 7) !== BUBE &&
      fb !== state.trumpf &&
      CARD_VALUES[ci & 7] <= 4 &&
      n[fb] === 1 &&
      ci !== state.high[fb]
    ) {
      state.playcd = i;
      return true;
    }
  }
  return false;
}

function abwerfen(state: EngineState): void {
  const gsp = [0, 0, 0, 0];
  const ze = [0, 0, 0, 0];
  const as = [0, 0, 0, 0];
  const ih = [0, 0, 0, 0];

  for (let i = 0; i < 32; i++) {
    if ((i & 7) !== BUBE && state.gespcd[i] === 2) gsp[i >> 3]++;
  }
  for (let i = 0; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    if ((ci & 7) !== BUBE) ih[ci >> 3]++;
    if ((ci & 7) === ZEHN) ze[ci >> 3] = 1;
    else if ((ci & 7) === AS) as[ci >> 3] = 1;
  }
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    const ci = state.cards[state.possi[i]];
    const cj = state.cards[state.possi[j]];
    let wi = CARD_VALUES[ci & 7];
    let wj = CARD_VALUES[cj & 7];
    let wio = wi;
    let wjo = wj;
    if (wi === 2) wi = 5;
    if (wj === 2) wj = 5;
    if (wi === 5 && wj === 5) {
      wi = ci >> 3;
      wj = cj >> 3;
    } else {
      if (state.stich > 7) {
        wi *= 2;
        wj *= 2;
        if (wi === 10 || (ci >> 3) === state.trumpf) wi += 12;
        if (wj === 10 || (cj >> 3) === state.trumpf) wj += 12;
        if (state.hatnfb[state.spieler][ci >> 3] !== 0) wi -= 7;
        if (state.hatnfb[state.spieler][cj >> 3] !== 0) wj -= 7;
      } else {
        if (wi === 5 || (ci >> 3) === state.trumpf) wi += 5;
        if (wj === 5 || (cj >> 3) === state.trumpf) wj += 5;
        if (wi < 4 && zehnblank(state, ci) && state.stich <= 7)
          wi += wi !== 0 ? 2 : 6;
        if (wj < 4 && zehnblank(state, cj) && state.stich <= 7)
          wj += wj !== 0 ? 2 : 6;
        if (state.vmh === 0) {
          if (state.trumpf === 4) {
            if ((ci & 7) !== BUBE && state.hatnfb[state.spieler][ci >> 3] !== 0)
              wi -= 30;
            if ((cj & 7) !== BUBE && state.hatnfb[state.spieler][cj >> 3] !== 0)
              wj -= 30;
          } else {
            const mi = state.spieler === left(state.ausspl) ? 2 : 1;
            wio = wi;
            wjo = wj;
            if (state.hatnfb[state.spieler][ci >> 3] === 0) wi += 8;
            else if (
              state.hatnfb[state.spieler][ci >> 3] !== 0 &&
              state.hatnfb[(state.ausspl + mi) % 3][ci >> 3] !== 1 &&
              ih[ci >> 3] + gsp[ci >> 3] > 4 &&
              as[ci >> 3] === 0 &&
              state.gespcd[(ci & ~7) | AS] !== 2
            ) {
              wi += 35;
            } else if (wi > 4) wi += 8;
            if (state.hatnfb[state.spieler][cj >> 3] === 0) wj += 8;
            else if (
              state.hatnfb[state.spieler][cj >> 3] !== 0 &&
              state.hatnfb[(state.ausspl + mi) % 3][cj >> 3] !== 1 &&
              ih[cj >> 3] + gsp[cj >> 3] > 4 &&
              as[cj >> 3] === 0 &&
              state.gespcd[(cj & ~7) | AS] !== 2
            ) {
              wj += 35;
            } else if (wj > 4) wj += 8;
            if (mi === 2 && state.hatnfb[(state.ausspl + mi) % 3][state.trumpf] !== 1) {
              let h = 0;
              if (
                state.hatnfb[(state.ausspl + mi) % 3][ci >> 3] === 1 &&
                wio <= 4
              ) {
                wi -= 30;
                h++;
              }
              if (
                state.hatnfb[(state.ausspl + mi) % 3][cj >> 3] === 1 &&
                wjo <= 4
              ) {
                wj -= 30;
                h++;
              }
              if (h === 2) {
                const hv = wi;
                wi = wj;
                wj = hv;
              }
            }
          }
          if (wi === wj && state.stich <= 3 && (ci >> 3) !== (cj >> 3)) {
            if (ih[ci >> 3] < ih[cj >> 3]) wi--;
            else if (ih[ci >> 3] > ih[cj >> 3]) wj--;
            else if (ih[ci >> 3] === 2) {
              if (as[ci >> 3] !== 0)
                wi -= state.spieler === left(state.ausspl) ? 1 : -1;
              if (as[cj >> 3] !== 0)
                wj -= state.spieler === left(state.ausspl) ? 1 : -1;
            }
            if (state.spieler === left(state.ausspl) || state.trumpf === 4) {
              const hv = wi;
              wi = wj;
              wj = hv;
            }
          }
        } else {
          if (
            state.possc === 2 &&
            ((state.stcd[0] & 7) === BUBE || (state.stcd[0] >> 3) === state.trumpf) &&
            (wio === 2 || wjo === 2) &&
            (wio >= 10 || wjo >= 10)
          ) {
            if (wio >= 10) {
              wi = 1;
              wj = 2;
            } else {
              wi = 2;
              wj = 1;
            }
            if (
              ((state.gespcd[BUBE] === 2 &&
                (state.gespcd[(state.trumpf << 3) | AS] === 2 ||
                  wio === 11 ||
                  wjo === 11)) ||
                ci === BUBE ||
                cj === BUBE ||
                state.gespcd[(2 << 3) | BUBE] !== 2 ||
                state.gespcd[(3 << 3) | BUBE] !== 2) &&
              !(
                state.gespcd[(2 << 3) | BUBE] === 2 &&
                state.gespcd[(3 << 3) | BUBE] !== 2 &&
                state.vmh === 1
              )
            ) {
              const hv = wi;
              wi = wj;
              wj = hv;
            }
          } else {
            if ((ci & 7) === BUBE) wi += 5;
            else if (state.hatnfb[state.spieler][ci >> 3] === 0 && wi >= 4) wi += 3;
            if ((cj & 7) === BUBE) wj += 5;
            else if (state.hatnfb[state.spieler][cj >> 3] === 0 && wj >= 4) wj += 3;
            if (state.vmh === 1 && state.spieler !== state.ausspl) {
              if (
                wi > 1 &&
                wi < 5 &&
                wj === 0 &&
                CARD_VALUES[state.stcd[0] & 7] === 0 &&
                state.hatnfb[state.spieler][state.stcd[0] >> 3] !== 0
              ) {
                wi = 1;
                wj = 2;
              } else if (
                wj > 1 &&
                wj < 5 &&
                wi === 0 &&
                CARD_VALUES[state.stcd[0] & 7] === 0 &&
                state.hatnfb[state.spieler][state.stcd[0] >> 3] !== 0
              ) {
                wi = 2;
                wj = 1;
              }
            }
          }
        }
      }
    }
    if (
      wi < wj ||
      (wi === wj &&
        CARD_VALUES[ci & 7] === 0 &&
        CARD_VALUES[cj & 7] === 0 &&
        (ci & 7) > (cj & 7))
    )
      j = i;
  }
  state.playcd = j;
}

function buttern(state: EngineState): boolean {
  const se = left(state.ausspl);
  const mi = state.spieler === state.ausspl ? right(state.ausspl) : state.ausspl;
  let fb = state.stcd[0] >> 3;
  if ((state.stcd[0] & 7) === BUBE) fb = state.trumpf;
  if (state.stich === 9 && state.spitzeang) return true;
  if (state.hatnfb[se][fb] === 0) return false;
  calcHigh(state, 2, 0);
  if (state.spieler === state.ausspl) {
    if (
      (fb === state.trumpf &&
        (state.trumpf < 4
          ? state.gespcd[(state.trumpf << 3) | AS] === 2
          : false) &&
        state.gespcd[0 | BUBE] === 2 &&
        state.gespcd[(1 << 3) | BUBE] === 2 &&
        state.gespcd[(2 << 3) | BUBE] === 2 &&
        state.gespcd[(3 << 3) | BUBE] === 2 &&
        rnd(state.seed, 1) > 0) ||
      ((state.stcd[0] & 7) === BUBE &&
        state.gespcd[(2 << 3) | BUBE] === 2 &&
        state.gespcd[(3 << 3) | BUBE] !== 2) ||
      higher(state.stcd[0], state.high[fb], state.trumpf) ||
      (state.hatnfb[mi][fb] === 1 && state.hatnfb[mi][state.trumpf] === 1) ||
      (state.trumpf === 4 &&
        (state.stcd[0] & 7) !== BUBE &&
        (state.gespcd[0 | BUBE] === 2 ||
          state.gespcd[(1 << 3) | BUBE] === 2 ||
          state.gespcd[(2 << 3) | BUBE] === 2 ||
          state.gespcd[(3 << 3) | BUBE] === 2)) ||
      (CARD_VALUES[state.stcd[0] & 7] > 4 && rnd(state.seed, 1) > 0)
    )
      return false;
    if (state.butternok !== 0) return rnd(state.seed, 1) !== 0;
    state.butternok = rnd(state.seed, 1);
    return true;
  }
  if (
    higher(state.stcd[0], state.high[state.trumpf], state.trumpf) &&
    higher(state.stcd[0], state.high[fb], state.trumpf)
  )
    return true;
  return (
    higher(state.stcd[0], state.high[fb], state.trumpf) &&
    state.hatnfb[state.spieler][fb] === 0
  );
}

function hatas(state: EngineState): boolean {
  const f = state.stcd[0] >> 3;
  let as = 0;
  for (let i = 0; i < state.possc; i++) {
    if (state.cards[state.possi[i]] === ((f << 3) | AS)) as = i + 1;
  }
  if (
    as === 0 ||
    (state.stcd[0] & 7) === BUBE ||
    f === state.trumpf ||
    CARD_VALUES[state.stcd[0] & 7] > 4 ||
    state.hatnfb[state.spieler][f] !== 0
  )
    return false;
  state.playcd = as - 1;
  return true;
}

function schnippeln(state: EngineState, f: number): boolean {
  if (state.gstsum >= 44 && state.gstsum < 60) return false;
  if (state.stich > 8 && state.gstsum <= 30) return false;
  const fb = state.stcd[0] >> 3;
  if (
    (state.stcd[0] & 7) === BUBE ||
    (state.stcd[f] & 7) === BUBE ||
    fb === state.trumpf ||
    (state.stcd[f] >> 3) === state.trumpf ||
    (f !== 0 && fb !== (state.stcd[1] >> 3)) ||
    state.gespcd[(fb << 3) | ZEHN] === 2 ||
    state.gespfb[fb] > 3
  ) {
    return false;
  }
  let as = 0;
  for (let i = 0; i < state.possc; i++) {
    if (state.cards[state.possi[i]] === ((fb << 3) | AS)) as = i + 1;
    if (state.cards[state.possi[i]] === ((fb << 3) | ZEHN)) return false;
  }
  if (as === 0) return false;
  state.possi[as - 1] = state.possi[--state.possc];
  let j = 0;
  let k = 0;
  for (let i = 1; i < state.possc; i++) {
    if (state.cards[state.possi[i]] < state.cards[state.possi[j]]) j = i;
    if (state.cards[state.possi[i]] > state.cards[state.possi[k]]) k = i;
  }
  const hi =
    f !== 0
      ? higher(state.stcd[0], state.stcd[1], state.trumpf) !==
        (state.spieler === state.ausspl)
      : state.cards[state.possi[j]] < state.stcd[0];
  state.playcd = hi ? j : k;
  return true;
}

function nichtspitze(state: EngineState): void {
  if (state.spitzeang) {
    const sp = topTrumpCard(state.trumpf);
    for (let i = 0; i < state.possc; i++) {
      if (state.cards[state.possi[i]] === sp) {
        state.possc--;
        for (; i < state.possc; i++) state.possi[i] = state.possi[i + 1];
        return;
      }
    }
  }
}

function spitzefangen(state: EngineState): boolean {
  if (!state.spitzeang || state.stich !== 9) return false;
  let t = -1;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if ((c & 7) === BUBE || (c >> 3) === state.trumpf) {
      if (t !== -1) return false;
      t = i;
    }
  }
  if (t === -1) return false;
  state.playcd = t !== 0 ? 0 : 1;
  return true;
}

function restbeimir(state: EngineState): boolean {
  let c: number;
  let h: number;
  const s = [left(state.spieler), right(state.spieler)];

  if (
    state.stich === 10 ||
    state.vmh !== 0 ||
    state.ausspl !== state.spieler ||
    state.trumpf < 0 ||
    state.trumpf > 4
  )
    return false;
  if (
    state.hatnfb[s[0]][state.trumpf] === 0 ||
    state.hatnfb[s[1]][state.trumpf] === 0
  ) {
    if (state.trumpf === 4) return false;
    h = -1;
    for (let k = 0; k < 10; k++) {
      c = state.cards[state.spieler * 10 + k];
      if (c >= 0) {
        if ((c >> 3) !== state.trumpf && (c & 7) !== BUBE) return false;
        if (
          h < 0 ||
          !higher(c, state.cards[state.spieler * 10 + h], state.trumpf)
        )
          h = k;
      }
    }
    for (let j = 0; j < 2; j++) {
      for (let k = state.handsp ? -1 : 0; k < 10; k++) {
        c = k < 0 ? state.prot2.skat[0][j] : state.cards[s[j] * 10 + k];
        if (
          c >= 0 &&
          higher(c, state.cards[state.spieler * 10 + h], state.trumpf)
        )
          return false;
      }
    }
    return true;
  }
  for (let i = 0; i < 4; i++) {
    if (
      i === state.trumpf ||
      (state.hatnfb[s[0]][i] !== 0 && state.hatnfb[s[1]][i] !== 0)
    )
      continue;
    h = SIEBEN + 1;
    for (let j = 0; j < 2; j++) {
      for (let k = state.handsp ? -1 : 0; k < 10; k++) {
        c = k < 0 ? state.prot2.skat[0][j] : state.cards[s[j] * 10 + k];
        if (
          c >= 0 &&
          (c >> 3) === i &&
          (c & 7) !== BUBE &&
          (c & 7) < h
        )
          h = c & 7;
      }
    }
    for (let k = 0; k < 10; k++) {
      c = state.cards[state.spieler * 10 + k];
      if (
        c >= 0 &&
        (c >> 3) === i &&
        (c & 7) !== BUBE &&
        (c & 7) > h
      )
        return false;
    }
  }
  return true;
}

function karobubespielen(state: EngineState): boolean {
  if (!state.karobubeanz) return false;
  for (let i = 0; i < state.possc; i++) {
    if (state.cards[state.possi[i]] === BUBE) {
      state.playcd = i;
      return true;
    }
  }
  return false;
}

function mBvsp(state: EngineState): void {
  if (ueberdoerfer(state)) return;
  if (!trumpfausspielen(state)) schenke(state);
}

function mBmsp(state: EngineState): void {
  if (fabwerfen(state)) return;
  if (!uebernehmen(state, 0, 1, 1)) schenke(state);
}

function mBhsp(state: EngineState): void {
  if (gewinnstich(state, 1)) return;
  if (fabwerfen(state)) return;
  if (
    !uebernehmen(
      state,
      higher(state.stcd[0], state.stcd[1], state.trumpf) ? 0 : 1,
      1,
      0,
    )
  )
    schenke(state);
}

function mBvns(state: EngineState): void {
  if (spitzefangen(state)) return;
  if (state.spieler === left(state.ausspl) && karobubespielen(state)) return;
  if (!hochausspielen(state)) abwerfen(state);
}

function mBmns(state: EngineState): void {
  if (spitzefangen(state)) return;
  if (karobubespielen(state)) return;
  if (state.spieler === state.ausspl) {
    if (
      (rnd(state.seed, 3) > 0 && schnippeln(state, 0)) ||
      (!ignorieren(state) && uebernehmen(state, 0, 1, 0))
    )
      return;
  } else {
    if (einstechen(state) || hatas(state)) return;
  }
  if (buttern(state)) schmieren(state);
  else abwerfen(state);
}

function mBhns(state: EngineState): void {
  if (gewinnstich(state, 0)) return;
  if (spitzefangen(state)) return;
  if (rnd(state.seed, 1) > 0 && karobubespielen(state)) return;
  if (rnd(state.seed, 3) > 0 && schnippeln(state, 1)) return;
  if (
    higher(state.stcd[0], state.stcd[1], state.trumpf) !==
    (state.spieler !== state.ausspl)
  ) {
    if (
      !genugdrin(state) ||
      !uebernehmen(state, state.spieler !== state.ausspl ? 1 : 0, 1, 0)
    )
      abwerfen(state);
  } else {
    schmieren(state);
  }
}

function mBsp(state: EngineState): void {
  state.playcd = 0;
  nichtspitze(state);
  if (state.vmh === 0) mBvsp(state);
  else if (state.vmh === 1) mBmsp(state);
  else mBhsp(state);
}

function mBns(state: EngineState): void {
  state.playcd = 0;
  if (state.vmh === 0) mBvns(state);
  else if (state.vmh === 1) mBmns(state);
  else mBhns(state);
}

// ---------------------------------------------------------------------------
// Null AI.
// ---------------------------------------------------------------------------

function kleiner(state: EngineState, i: number, j: number): boolean {
  return kleinerW(
    state.cards[state.possi[i]] & 7,
    state.cards[state.possi[j]] & 7,
  );
}

function hat(state: EngineState, i: number): boolean {
  return state.hatnfb[state.spieler][state.cards[state.possi[i]] >> 3] === 0;
}

function nAnwert(state: EngineState, c: number): number {
  const fb = c >> 3;
  if (state.hatnfb[state.spieler][fb] !== 0) return 0;
  for (
    let i = AS;
    i <= SIEBEN;
    i =
      i === AS
        ? KOENIG
        : i === BUBE
          ? ZEHN
          : i === ZEHN
            ? NEUN
            : i + 1
  ) {
    if (c === ((fb << 3) | i)) return 1;
    if (state.gespcd[(fb << 3) | i] !== 2) break;
  }
  if ((c & 7) === SIEBEN) {
    const m =
      left(state.ausspl) !== state.spieler
        ? left(state.ausspl)
        : right(state.ausspl);
    if (state.hatnfb[m][fb] !== 1 && state.nochinfb[fb] > 4) return 2;
  }
  if (state.wirftabfb[fb]) return 5;
  if (state.aussplfb[fb]) return 3;
  if (state.hattefb[fb]) return 6;
  return 4;
}

function nAnspiel(state: EngineState): number {
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    const wi = nAnwert(state, state.cards[state.possi[i]]);
    const wj = nAnwert(state, state.cards[state.possi[j]]);
    if (wi > wj || (wi === wj && kleiner(state, i, j))) j = i;
  }
  return j;
}

function nAbwert(state: EngineState, c: number): number {
  const fb = c >> 3;
  if ((c & 7) >= ACHT) return 0;
  for (let i = 0; i < state.possc; i++) {
    if (state.cards[state.possi[i]] === ((fb << 3) | SIEBEN)) return 1;
  }
  if (state.hatnfb[state.spieler][fb] !== 0) return 2;
  if (state.aussplfb[fb]) return 3;
  if (state.wirftabfb[fb]) return 7;
  if (state.hattefb[fb]) return 6;
  let n = 0;
  for (let i = 0; i < state.possc; i++) {
    if ((state.cards[state.possi[i]] >> 3) === fb) n++;
  }
  if (n < 3) return 5;
  return 4;
}

function nAbwerfen(state: EngineState): number {
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    const wi = nAbwert(state, state.cards[state.possi[i]]);
    const wj = nAbwert(state, state.cards[state.possi[j]]);
    if (wi > wj || (wi === wj && !kleiner(state, i, j))) j = i;
  }
  return j;
}

function minmax(state: EngineState, f: boolean): number {
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    const hi = hat(state, i);
    const hj = hat(state, j);
    if ((hi && !hj) || (kleiner(state, i, j) !== f && (hi || !hj))) j = i;
  }
  return j;
}

function minmaxfb(state: EngineState, f: boolean, fb: number): number {
  let j = -1;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if (
      (j < 0 && (c >> 3) === fb) ||
      ((c >> 3) === fb && kleiner(state, i, j) !== f)
    )
      j = i;
  }
  return Math.max(j, 0);
}

function drunter(state: EngineState, f: boolean): number {
  let j = 0;
  for (let i = 1; i < state.possc; i++) {
    if (
      higher(
        state.cards[state.possi[j]],
        state.cards[state.possi[i]],
        state.trumpf,
      )
    )
      j = i;
  }
  for (let i = 0; i < state.possc; i++) {
    if (
      higher(state.stcd[f ? 1 : 0], state.cards[state.possi[i]], state.trumpf) &&
      higher(
        state.cards[state.possi[i]],
        state.cards[state.possi[j]],
        state.trumpf,
      )
    )
      j = i;
  }
  return j;
}

function drunterdrue(state: EngineState): number {
  const fb = state.stcd[0] >> 3;
  let i = -1;
  for (
    let w = state.stcd[0] & 7;
    w >= AS;
    w = w === NEUN ? ZEHN : w === ZEHN ? BUBE : w === KOENIG ? AS : w - 1
  ) {
    if (i < 0) {
      i = 0;
      continue;
    }
    for (i = 0; i < state.possc; i++) {
      if (state.cards[state.possi[i]] === ((fb << 3) | w)) return i;
    }
    if (state.gespcd[(fb << 3) | w] !== 2) break;
  }
  return drunter(state, false);
}

function mNsp(state: EngineState): void {
  const ufb = [0];
  const mfb = [0, 0, 0, 0];
  const sfb = [0, 0, 0, 0];

  if (state.vmh === 0) {
    if (state.naussplfb[state.spieler] === -1) {
      state.playcd = minmax(state, false);
    } else {
      state.playcd = minmaxfb(state, false, state.naussplfb[state.spieler]);
    }
  } else if (state.hatnfb[state.spieler][state.stcd[0] >> 3] !== 0) {
    if (
      nullDicht(
        state,
        state.spieler,
        state.handsp,
        state.prot2.skat[1],
        ufb,
        mfb,
        sfb,
      )
    ) {
      state.playcd = minmax(state, true);
    } else {
      state.playcd = minmaxfb(state, true, ufb[0]);
    }
  } else {
    state.playcd = drunter(
      state,
      state.vmh === 2
        ? !higher(state.stcd[0], state.stcd[1], state.trumpf)
        : false,
    );
  }
}

function mNns(state: EngineState, s: number): void {
  if (state.revolang && state.spieler !== state.ausspl) {
    state.playcd = minmax(state, false);
    return;
  }
  const sga = state.spieler === state.ausspl;
  if (state.vmh === 0) state.playcd = nAnspiel(state);
  else if (state.hatnfb[s][state.stcd[0] >> 3] !== 0)
    state.playcd = nAbwerfen(state);
  else if (state.vmh === 1) {
    if (sga) state.playcd = drunter(state, false);
    else state.playcd = drunterdrue(state);
  } else if (
    higher(state.stcd[0], state.stcd[1], state.trumpf) !== sga
  ) {
    state.playcd = minmax(state, true);
  } else {
    state.playcd = minmax(state, false);
    if (
      !higher(
        state.stcd[sga ? 0 : 1],
        state.cards[state.possi[state.playcd]],
        state.trumpf,
      )
    ) {
      state.playcd = minmax(state, true);
    }
  }
}

function nullStich(state: EngineState): void {
  for (let i = 0; i < 3; i++) state.nochinfb[state.stcd[i] >> 3]--;
  const fb1 = state.stcd[0] >> 3;
  if (state.ausspl !== state.spieler) {
    const fb2 = state.stcd[(state.spieler - state.ausspl + 3) % 3] >> 3;
    if (fb1 !== fb2) state.wirftabfb[fb2] = true;
    else state.hattefb[fb2] = true;
  } else {
    state.aussplfb[fb1] = true;
    state.hattefb[fb1] = true;
  }
}

// ---------------------------------------------------------------------------
// Ramsch AI.
// ---------------------------------------------------------------------------

function zweibuben(state: EngineState): boolean {
  if (state.stich !== 9 || state.possc !== 2) return false;
  const c0 = state.cards[state.possi[0]];
  const c1 = state.cards[state.possi[1]];
  if ((c0 & 7) !== BUBE || (c1 & 7) !== BUBE) return false;
  const gespb =
    (state.gespcd[0 | BUBE] === 2 ? 1 : 0) +
    (state.gespcd[(1 << 3) | BUBE] === 2 ? 1 : 0) +
    (state.gespcd[(2 << 3) | BUBE] === 2 ? 1 : 0) +
    (state.gespcd[(3 << 3) | BUBE] === 2 ? 1 : 0);

  if (state.vmh === 0 || (state.vmh === 1 && (state.stcd[0] & 7) !== BUBE)) {
    if ((c0 >> 3) === 3 || (c1 >> 3) === 3) {
      if ((c0 >> 3) === 0 || (c1 >> 3) === 0) {
        if (gespb !== 0) state.playcd = (c1 >> 3) === 0 ? 1 : 0;
        else state.playcd = (c1 >> 3) === 3 ? 1 : 0;
      } else {
        state.playcd = (c0 >> 3) === 3 ? 1 : 0;
      }
      return true;
    }
    if ((c0 >> 3) === 2 || (c1 >> 3) === 2) {
      if ((c0 >> 3) === 0 || (c1 >> 3) === 0) {
        if (gespb !== 0) state.playcd = (c1 >> 3) === 0 ? 1 : 0;
        else state.playcd = (c1 >> 3) === 2 ? 1 : 0;
      }
      return true;
    }
    return true;
  }
  if (
    state.vmh === 1 ||
    (state.vmh === 2 &&
      ((state.stcd[0] & 7) !== BUBE ? 1 : 0) +
        ((state.stcd[1] & 7) !== BUBE ? 1 : 0) ===
        1)
  ) {
    if ((c0 >> 3) === 3 || (c1 >> 3) === 3) {
      if ((c0 >> 3) === 0 || (c1 >> 3) === 0) {
        if (gespb > 1) state.playcd = (c1 >> 3) === 0 ? 1 : 0;
        else state.playcd = (c1 >> 3) === 3 ? 1 : 0;
        return true;
      }
      if ((c0 >> 3) === 1 || (c1 >> 3) === 1) {
        if (gespb > 1) state.playcd = (c1 >> 3) === 1 ? 1 : 0;
        else {
          if (
            state.stcd[0] === ((2 << 3) | BUBE) ||
            (state.vmh === 2 && state.stcd[1] === ((2 << 3) | BUBE))
          ) {
            state.playcd = (c1 >> 3) === 1 ? 1 : 0;
          } else {
            state.playcd = (c1 >> 3) === 3 ? 1 : 0;
          }
        }
        return true;
      }
      return true;
    }
    if ((c0 >> 3) === 2 || (c1 >> 3) === 2) {
      if ((c0 >> 3) === 0 || (c1 >> 3) === 0) {
        if (gespb > 1) state.playcd = (c1 >> 3) === 0 ? 1 : 0;
        else {
          if (
            state.stcd[0] === ((1 << 3) | BUBE) ||
            (state.vmh === 2 && state.stcd[1] === ((1 << 3) | BUBE))
          ) {
            state.playcd = (c1 >> 3) === 0 ? 1 : 0;
          } else {
            state.playcd = (c1 >> 3) === 2 ? 1 : 0;
          }
        }
      }
      return true;
    }
    return true;
  }
  if ((state.stcd[0] & 7) !== BUBE && (state.stcd[1] & 7) !== BUBE) {
    state.playcd = (c1 >> 3) === 3 || (c1 >> 3) === 2 ? 1 : 0;
  } else {
    state.playcd = (c1 >> 3) === 1 || (c1 >> 3) === 0 ? 1 : 0;
  }
  return true;
}

function bubeanspielen(state: EngineState): boolean {
  let bb = -1;
  let nbb = 0;
  for (let j = 0; j < state.possc; j++) {
    const c = state.cards[state.possi[j]];
    if ((c & 7) === BUBE) {
      nbb++;
      if (c >> 3 !== 0) bb = j;
    }
  }
  if (nbb > 1 || bb < 0) return false;
  for (let j = 0; j < 4; j++) {
    if (state.gespcd[(j << 3) | BUBE] === 2) return false;
  }
  state.playcd = bb;
  return true;
}

function sicher(
  state: EngineState,
  fb: number,
  pc: number[],
  le: number[],
): boolean {
  const mk = new Array<number>(7).fill(0);
  const ak = new Array<number>(7).fill(0);
  const p = new Array<number>(7).fill(0);

  le[0] = 0;
  if (
    state.hatnfb[left(state.ausspl + state.vmh)][fb] === 1 &&
    state.hatnfb[right(state.ausspl + state.vmh)][fb] === 1
  ) {
    return false;
  }
  let mkz = 0;
  let akz = 0;
  for (let i = 7; i >= 0; i--) {
    if (i === BUBE) continue;
    if (state.gespcd[(fb << 3) | i] !== 2) {
      let j = 0;
      for (; j < state.possc; j++) {
        if (state.cards[state.possi[j]] === ((fb << 3) | i)) break;
      }
      if (j < state.possc) {
        mk[mkz] = i;
        p[mkz] = j;
        mkz++;
      } else ak[akz++] = i;
    }
  }
  let i = 0;
  for (; i < mkz && i < akz; i++) {
    if (mk[i] < ak[i]) break;
  }
  if (i < mkz && i < akz) {
    pc[0] = p[mkz > 1 ? 1 : 0];
    if ((state.cards[state.possi[pc[0]]] & 7) <= ZEHN) {
      pc[0] = p[0];
    }
    if (mkz === 1 && (state.cards[state.possi[pc[0]]] & 7) > ZEHN) {
      le[0] = 1;
    }
    return true;
  }
  return false;
}

function moeglklein(state: EngineState): void {
  for (let pc = 1; pc < state.possc; pc++) {
    const fb = state.cards[state.possi[pc]] >> 3;
    const fp = state.cards[state.possi[state.playcd]] >> 3;
    const mgb =
      state.vmh !== 0 ||
      state.hatnfb[left(state.ausspl)][fb] !== 1 ||
      state.hatnfb[right(state.ausspl)][fb] !== 1;
    const mgp =
      state.vmh !== 0 ||
      state.hatnfb[left(state.ausspl)][fp] !== 1 ||
      state.hatnfb[right(state.ausspl)][fp] !== 1;
    if ((state.cards[state.possi[state.playcd]] & 7) === BUBE) {
      if ((state.cards[state.possi[pc]] & 7) === BUBE) {
        if (
          state.cards[state.possi[pc]] >> 3 >
          state.cards[state.possi[state.playcd]] >> 3
        )
          state.playcd = pc;
      } else if (mgb) {
        state.playcd = pc;
      }
    } else {
      if ((state.cards[state.possi[pc]] & 7) !== BUBE) {
        const wc = state.cards[state.possi[pc]];
        const wp = state.cards[state.possi[state.playcd]];
        if (
          ((wc & 7) > (wp & 7) &&
            ((wc & 7) !== ACHT ||
              (wp & 7) !== DAME ||
              state.vmh === 0 ||
              state.gespcd[(wc & ~7) | NEUN] === 2) &&
            mgb) ||
          !mgp
        ) {
          state.playcd = pc;
        }
      } else if (!mgp) {
        state.playcd = pc;
      }
    }
  }
}

function nimmBube(state: EngineState): void {
  if (
    state.stich >= 7 ||
    CARD_VALUES[state.stcd[0] & 7] + CARD_VALUES[state.stcd[1] & 7] > 4 ||
    (state.gespcd[BUBE] !== 2 &&
      state.gespcd[(1 << 3) | BUBE] !== 2 &&
      state.gespcd[(2 << 3) | BUBE] !== 2 &&
      state.gespcd[(3 << 3) | BUBE] !== 2)
  )
    return;
  for (let pc = 0; pc < state.possc; pc++) {
    const c = state.cards[state.possi[pc]];
    if (c === ((3 << 3) | BUBE) || c === ((2 << 3) | BUBE)) {
      state.playcd = pc;
      return;
    }
  }
}

function moegldrunter(state: EngineState, sc: number): void {
  const pcl = [0];
  const le = [0];
  let w1 = 0;
  let w2 = 0;
  let wc = 30;

  const fb = state.cards[state.possi[0]] >> 3;
  let pc = 1;
  for (; pc < state.possc; pc++) {
    if ((state.cards[state.possi[pc]] >> 3) !== fb) break;
  }
  const fr = pc !== state.possc;
  let f = false;
  for (pc = 0; pc < state.possc; pc++) {
    const card = state.cards[state.possi[pc]];
    if (higher(sc, card, state.trumpf)) {
      if (f) {
        if (fr) {
          if ((card & 7) === BUBE) {
            w1 = 30 + (card >> 3);
          } else {
            w1 = 7 - (card & 7);
            if (sicher(state, card >> 3, pcl, le)) w1 += 10;
          }
          const best = state.cards[state.possi[state.playcd]];
          if ((best & 7) === BUBE) {
            w2 = 30 + (best >> 3);
          } else {
            w2 = 7 - (best & 7);
            if (sicher(state, best >> 3, pcl, le)) w2 += 10;
          }
        } else {
          w1 = 7 - (card & 7);
          w2 = 7 - (state.cards[state.possi[state.playcd]] & 7);
        }
        if (w1 > w2) {
          state.playcd = pc;
          wc = w1;
        }
      } else {
        state.playcd = pc;
        f = true;
      }
    }
  }
  if (!f) moeglklein(state);
  else if (fr && state.vmh === 2 && wc < 10) nimmBube(state);
}

function ggdurchmarsch(state: EngineState): boolean {
  if (
    ((state.rstich[0] ? 1 : 0) +
      (state.rstich[1] ? 1 : 0) +
      (state.rstich[2] ? 1 : 0) >
      1) ||
    (state.stcd[0] & 7) === SIEBEN ||
    (state.vmh === 2 &&
      state.stich !== 1 &&
      !higher(state.stcd[0], state.stcd[1], state.trumpf))
  )
    return false;
  const sn = (state.ausspl + state.vmh) % 3;
  for (let i = 3; i >= 0; i--) {
    const bb = (i << 3) | BUBE;
    if (state.gespcd[bb] !== 2) {
      for (let k = 0; k < 10; k++) {
        if (state.cards[sn * 10 + k] === bb) return false;
      }
      break;
    }
  }
  if (
    ((state.stcd[0] & 7) === BUBE &&
      ((state.hatnfb[left(state.ausspl)][4] === 1 &&
        state.hatnfb[right(state.ausspl)][4] === 1) ||
        (state.gespcd[0 | BUBE] === 2 &&
          state.gespcd[(1 << 3) | BUBE] === 2 &&
          state.gespcd[(2 << 3) | BUBE] === 2 &&
          state.gespcd[(3 << 3) | BUBE] === 2))) ||
    (state.stcd[0] & 7) < KOENIG
  ) {
    state.ggdurchm[sn] = true;
  }
  if (!state.ggdurchm[sn]) return false;
  let j = 0;
  let h = 0;
  if (state.vmh === 2 && !higher(state.stcd[0], state.stcd[1], state.trumpf)) h = 1;
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if (!higher(state.stcd[h], c, state.trumpf)) {
      if (
        j === 0 ||
        CARD_VALUES[c & 7] < CARD_VALUES[state.cards[state.possi[j - 1]] & 7]
      )
        j = i + 1;
    }
  }
  if (j === 0) {
    for (let i = 0; i < state.possc; i++) {
      const c = state.cards[state.possi[i]];
      if (
        j === 0 ||
        GGDMW[c & 7] < GGDMW[state.cards[state.possi[j - 1]] & 7]
      )
        j = i + 1;
    }
  }
  state.playcd = j - 1;
  return true;
}

function mBvr(state: EngineState): void {
  if (zweibuben(state)) return;
  if (bubeanspielen(state)) return;
  let f = false;
  let lef = 0;
  const pc = [0];
  const le = [0];
  for (let fb = 0; fb < 4; fb++) {
    if (sicher(state, fb, pc, le)) {
      if (f) {
        if (
          le[0] > lef ||
          (RSWERT[state.cards[state.possi[pc[0]]] & 7] >
            RSWERT[state.cards[state.possi[state.playcd]] & 7] &&
            le[0] >= lef)
        ) {
          state.playcd = pc[0];
          lef = le[0];
        }
      } else {
        state.playcd = pc[0];
        lef = le[0];
        f = true;
      }
    }
  }
  if (!f || (state.cards[state.possi[state.playcd]] & 7) <= ZEHN) {
    state.playcd = 0;
    moeglklein(state);
  }
}

function mBmr(state: EngineState): void {
  if (ggdurchmarsch(state)) return;
  if (zweibuben(state)) return;
  moegldrunter(state, state.stcd[0]);
}

function mBhr(state: EngineState): void {
  if (ggdurchmarsch(state)) return;
  if (zweibuben(state)) return;
  moegldrunter(
    state,
    higher(state.stcd[0], state.stcd[1], state.trumpf)
      ? state.stcd[0]
      : state.stcd[1],
  );
}

function mBramsch(state: EngineState): void {
  state.playcd = 0;
  if (state.vmh === 0) mBvr(state);
  else if (state.vmh === 1) mBmr(state);
  else mBhr(state);
}

export function unsichFb(state: EngineState, sn: number, s: number[]): number {
  const pc = [0];
  const le = [0];
  for (state.possc = 0; state.possc < 10; state.possc++) {
    state.possi[state.possc] = sn * 10 + state.possc;
  }
  let n = 0;
  for (let fb = 0; fb < 4; fb++) {
    s[fb] = 1;
    if (sicher(state, fb, pc, le)) {
      s[fb] = 0;
      n++;
    }
  }
  return n;
}

// ---------------------------------------------------------------------------
// Null initialization / bidding check.
// ---------------------------------------------------------------------------

export function initNull(state: EngineState): void {
  for (let i = 0; i < 4; i++) {
    state.wirftabfb[i] = false;
    state.hattefb[i] = false;
    state.aussplfb[i] = false;
    state.nochinfb[i] = 8;
  }
}

export function testNull(state: EngineState, sn: number): void {
  state.naussplfb[sn] = -1;
  const sk = [state.cards[30], state.cards[31]];
  const ufb = [0];
  const mfb = [0, 0, 0, 0];
  const sfb = [0, 0, 0, 0];

  if (nullDicht(state, sn, true, sk, ufb, mfb, sfb)) {
    let i = 0;
    for (; i < 4 && mfb[i] !== 0; i++);
    if (sn !== state.ausspl || i < 4) {
      if (sn === state.ausspl) state.naussplfb[sn] = i;
      state.maxrw[sn] = NULL_VALUES[state.revolution ? 4 : 3];
      state.maxrw[sn] = NULL_VALUES[1];
      return;
    }
  }
  const a = [0, 0, 0, 0];
  const l = [0, 0, 0, 0];
  const n = [0, 0, 0, 0];
  const m = [0, 0, 0, 0];
  const h = [0, 0, 0, 0];
  const s = [0, 0, 0, 0];
  let f = true;
  for (let i = 0; i < 10; i++) {
    const c = state.cards[10 * sn + i];
    a[c >> 3]++;
    if ((c & 7) > BUBE) l[c >> 3]++;
    else if ((c & 7) < BUBE && (c & 7) !== ZEHN) h[c >> 3] = 1;
    else m[c >> 3] = 1;
    if ((c & 7) === NEUN) n[c >> 3] = 1;
    if ((c & 7) === SIEBEN) s[c >> 3] = 1;
  }
  for (let i = 0; i < 4; i++) {
    if (
      (a[i] !== 0 && l[i] !== a[i] && l[i] < 2) ||
      (l[i] === 1 && n[i] !== 0) ||
      (l[i] !== 3 && m[i] === 0 && h[i] !== 0) ||
      (a[i] > 2 && s[i] === 0)
    )
      f = false;
  }
  if (f) state.maxrw[sn] = NULL_VALUES[1];
}

// ---------------------------------------------------------------------------
// Remaining-card bookkeeping and main dispatch.
// ---------------------------------------------------------------------------

export function adjfb(state: EngineState, s: number, v: number): void {
  const fb = [false, false, false, false, false];
  const n = state.handsp && s !== state.spieler ? 12 : 10;
  for (let i = 0; i < n; i++) {
    const c = i < 10 ? state.cards[10 * s + i] : state.prot2.skat[0][i - 10];
    if (c >= 0) {
      if (state.trumpf !== -1 && (c & 7) === BUBE) fb[state.trumpf] = true;
      else fb[c >> 3] = true;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (!fb[i]) {
      if (state.hatnfb[s][i] !== 1) state.hatnfb[s][i] = v;
    }
  }
}

export function makeBest(state: EngineState, s: number): void {
  if (state.possc === 1) state.playcd = 0;
  else if (state.trumpf > 4) mBramsch(state);
  else if (state.trumpf >= 0) {
    if (s === state.spieler) mBsp(state);
    else mBns(state);
  } else {
    if (s === state.spieler) mNsp(state);
    else mNns(state, s);
  }
}

export { nullStich };
