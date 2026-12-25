// XSkat PWA — Schieberamsch AI.
// Port of XSkat.java comp_sramsch (6984-7126) for the single-player PWA.
// In this application playsramsch is driven by options.schieberamsch; the
// ramschspiele/klopfen branch is never active.

import type { EngineState } from './types.ts';
import { CARD_VALUES, RANK } from './constants.ts';
import { higher } from './cards.ts';

function left(s: number): number {
  return (s + 1) % 3;
}

function right(s: number): number {
  return (s + 2) % 3;
}

function swap(arr: number[], i: number, j: number): void {
  const tmp = arr[i];
  arr[i] = arr[j];
  arr[j] = tmp;
}

function sicher(state: EngineState, fb: number, pc: number[], le: number[]): boolean {
  const mk: number[] = [];
  const ak: number[] = [];
  const p: number[] = [];

  le[0] = 0;
  if (
    state.hatnfb[left(state.ausspl + state.vmh)][fb] === 1 &&
    state.hatnfb[right(state.ausspl + state.vmh)][fb] === 1
  ) {
    return false;
  }

  for (let i = 7; i >= 0; i--) {
    if (i === RANK.JACK) continue;
    if (state.gespcd[(fb << 3) | i] !== 2) {
      let j = 0;
      for (; j < state.possc; j++) {
        if (state.cards[state.possi[j]] === ((fb << 3) | i)) break;
      }
      if (j < state.possc) {
        mk.push(i);
        p.push(j);
      } else {
        ak.push(i);
      }
    }
  }

  let i = 0;
  for (; i < mk.length && i < ak.length; i++) {
    if (mk[i] < ak[i]) break;
  }
  if (i < mk.length && i < ak.length) {
    pc[0] = p[mk.length > 1 ? 1 : 0];
    if ((state.cards[state.possi[pc[0]]] & 7) <= RANK.TEN) {
      pc[0] = p[0];
    }
    if (mk.length === 1 && (state.cards[state.possi[pc[0]]] & 7) > RANK.TEN) {
      le[0] = 1;
    }
    return true;
  }
  return false;
}

function unsich_fb(state: EngineState, sn: number, s: number[]): number {
  const pc = [0];
  const le = [0];

  for (let pos = 0; pos < 10; pos++) {
    state.possi[pos] = sn * 10 + pos;
  }
  state.possc = 10;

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

function drueck(state: EngineState, sn: number, f: number, n: number, p: number[]): void {
  for (let i = 0; i < 8 && n !== 0 && state.gedr < 2; i++) {
    if (state.inhand[f][i]) {
      state.inhand[f][i] = false;
      p[f] -= CARD_VALUES[i];
      const card = (f << 3) + i;
      if (state.gedr === 0 && state.cards[31] === card) {
        swap(state.cards, 30, 31);
      } else {
        for (let j = 0; j < 10; j++) {
          if (state.cards[sn * 10 + j] === card) {
            swap(state.cards, 30 + state.gedr, sn * 10 + j);
            break;
          }
        }
      }
      state.gedr++;
      n--;
    }
  }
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
    if ((state.cards[state.possi[state.playcd]] & 7) === RANK.JACK) {
      if ((state.cards[state.possi[pc]] & 7) === RANK.JACK) {
        if (
          (state.cards[state.possi[pc]] >> 3) >
          (state.cards[state.possi[state.playcd]] >> 3)
        ) {
          state.playcd = pc;
        }
      } else if (mgb) {
        state.playcd = pc;
      }
    } else {
      if ((state.cards[state.possi[pc]] & 7) !== RANK.JACK) {
        if (
          (((state.cards[state.possi[pc]] & 7) > (state.cards[state.possi[state.playcd]] & 7) &&
            ((state.cards[state.possi[pc]] & 7) !== RANK.EIGHT ||
              (state.cards[state.possi[state.playcd]] & 7) !== RANK.QUEEN ||
              state.vmh === 0 ||
              state.gespcd[(state.cards[state.possi[pc]] & ~7) | RANK.NINE] === 2)) &&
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

function nimm_bube(state: EngineState): void {
  if (
    state.stich >= 7 ||
    CARD_VALUES[state.stcd[0] & 7] + CARD_VALUES[state.stcd[1] & 7] > 4 ||
    (state.gespcd[RANK.JACK] !== 2 &&
      state.gespcd[(1 << 3) | RANK.JACK] !== 2 &&
      state.gespcd[(2 << 3) | RANK.JACK] !== 2 &&
      state.gespcd[(3 << 3) | RANK.JACK] !== 2)
  ) {
    return;
  }
  for (let pc = 0; pc < state.possc; pc++) {
    const card = state.cards[state.possi[pc]];
    if (card === ((3 << 3) | RANK.JACK) || card === ((2 << 3) | RANK.JACK)) {
      state.playcd = pc;
      return;
    }
  }
}

function moegldrunter(state: EngineState, sc: number): void {
  const fb = state.cards[state.possi[0]] >> 3;
  let pc = 1;
  for (; pc < state.possc; pc++) {
    if ((state.cards[state.possi[pc]] >> 3) !== fb) break;
  }
  const fr = pc !== state.possc;
  let f = false;
  let wc = 30;
  const pcl = [0];
  const le = [0];

  for (pc = 0; pc < state.possc; pc++) {
    const card = state.cards[state.possi[pc]];
    if (higher(sc, card, state.trumpf)) {
      if (f) {
        let w1: number;
        let w2: number;
        if (fr) {
          if ((card & 7) === RANK.JACK) {
            w1 = 30 + (card >> 3);
          } else {
            w1 = 7 - (card & 7);
            if (sicher(state, card >> 3, pcl, le)) {
              w1 += 10;
            }
          }
          const cur = state.cards[state.possi[state.playcd]];
          if ((cur & 7) === RANK.JACK) {
            w2 = 30 + (cur >> 3);
          } else {
            w2 = 7 - (cur & 7);
            if (sicher(state, cur >> 3, pcl, le)) {
              w2 += 10;
            }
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
  if (!f) {
    moeglklein(state);
  } else if (fr && state.vmh === 2 && wc < 10) {
    nimm_bube(state);
  }
}

/**
 * Port of XSkat's comp_sramsch for Schieberamsch (options.schieberamsch).
 *
 * Returns true when the computer pushes (declines the Skat) without touching
 * the cards; returns false when it takes the Skat and runs the upstream
 * improve/discard algorithm.
 */
export function compSramsch(state: EngineState, sn: number): boolean {
  const p = [0, 0, 0, 0];
  const t = [0, 0, 0, 0];
  const s = [0, 0, 0, 0];
  const o = [0, 0, 0, 0];
  const b = [0, 0, 0, 0];
  const dum = [0, 0, 0, 0];

  let n = unsich_fb(state, sn, s);

  let bb = 0;
  for (let i = 0; i < 10; i++) {
    const c = state.cards[sn * 10 + i];
    if ((c & 7) === RANK.JACK) {
      bb++;
      b[c >> 3] = 1;
    }
  }

  if (state.options.schieberamsch) {
    if (sn === left(state.ausspl)) {
      if (
        (n <= 3 && bb === 0) ||
        (n === 1 && bb <= 1 && b[3] === 0) ||
        n === 0
      ) {
        // Computer pushes: di_verdoppelt(false, false) returns true.
        return true;
      }
    } else if (
      (n === 3 && bb === 0) ||
      (n === 2 && bb <= 1 && b[3] === 0) ||
      (n === 1 && bb <= 2) ||
      n === 0
    ) {
      // Computer pushes: di_verdoppelt(false, false) returns true.
      return true;
    }
  } else {
    return false;
  }

  for (let fb = 0; fb < 4; fb++) {
    for (let c = 0; c < 8; c++) {
      state.inhand[fb][c] = false;
    }
    p[fb] = 0;
    t[fb] = 0;
    o[fb] = fb;
  }

  if (
    ((state.vmh !== 0 &&
      state.prot2.verdopp[right(state.ausspl + state.vmh)] !== 1) ||
      (state.vmh === 2 &&
        state.prot2.verdopp[right(state.ausspl + state.vmh)] === 1 &&
        state.prot2.verdopp[left(state.ausspl + state.vmh)] !== 1)) &&
    (((state.cards[30] & 7) > RANK.TEN && (state.cards[31] & 7) > RANK.TEN) ||
      (state.cards[30] & 7) === RANK.SEVEN ||
      (state.cards[31] & 7) === RANK.SEVEN) &&
    ((state.cards[30] & 7) >= RANK.NINE || (state.cards[31] & 7) >= RANK.NINE)
  ) {
    state.ggdurchm[sn] = true;
  }

  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 10; j++) {
      if (
        CARD_VALUES[state.cards[10 * sn + j] & 7] >
        CARD_VALUES[state.cards[30 + i] & 7]
      ) {
        swap(state.cards, 30 + i, 10 * sn + j);
      }
    }
    if ((state.cards[30 + i] & 7) === RANK.JACK) {
      for (let j = 0; j < 10; j++) {
        if ((state.cards[10 * sn + j] & 7) !== RANK.JACK) {
          swap(state.cards, 30 + i, 10 * sn + j);
          break;
        }
      }
    }
  }

  for (let i = 0; i < 10; i++) {
    state.spcards[i] = state.cards[sn * 10 + i];
  }
  state.spcards[10] = state.cards[30];
  state.spcards[11] = state.cards[31];

  bb = 0;
  b[0] = b[1] = b[2] = b[3] = 0;
  for (let i = 0; i < 12; i++) {
    const c = state.spcards[i];
    if ((c & 7) !== RANK.JACK) {
      p[c >> 3] += CARD_VALUES[c & 7];
      t[c >> 3]++;
      state.inhand[c >> 3][c & 7] = true;
    } else {
      bb++;
      b[c >> 3] = 1;
    }
  }

  for (let fb = 0; fb < 4; fb++) {
    for (let i = fb + 1; i < 4; i++) {
      if (p[o[fb]] < p[o[i]]) {
        const j = o[i];
        o[i] = o[fb];
        o[fb] = j;
      }
    }
  }

  state.gedr = 0;
  let ea = 0;
  for (let i = 0; i < 4; i++) {
    if (t[i] === 1 && state.inhand[i][RANK.ACE]) {
      ea++;
    }
  }
  if (ea < 2) {
    for (let i = 0; i < 4; i++) {
      if (
        t[i] === 2 &&
        state.inhand[i][RANK.ACE] &&
        state.inhand[i][RANK.TEN]
      ) {
        drueck(state, sn, i, 2, dum);
        break;
      }
    }
  }

  for (n = 1; n < 8 && state.gedr < 2; n++) {
    for (let j = 0; j < 4 && state.gedr < 2; j++) {
      const i = o[j];
      if (t[i] === n && s[i] === 0) {
        if (n === 1) {
          if (!state.inhand[i][RANK.EIGHT]) {
            drueck(state, sn, i, 1, dum);
          }
        } else if (n === 2) {
          if (state.inhand[i][RANK.SEVEN] || state.inhand[i][RANK.EIGHT]) {
            drueck(state, sn, i, 1, dum);
          } else {
            drueck(state, sn, i, 2, dum);
          }
        } else if (n === 3) {
          switch (
            (state.inhand[i][RANK.SEVEN] ? 1 : 0) +
            (state.inhand[i][RANK.EIGHT] ? 1 : 0) +
            (state.inhand[i][RANK.NINE] ? 1 : 0)
          ) {
            case 3:
              break;
            case 2:
              drueck(state, sn, i, 1, dum);
              break;
            default:
              drueck(state, sn, i, 2, dum);
              break;
          }
        } else {
          drueck(state, sn, i, 2, dum);
        }
      }
    }
  }

  return false;
}
