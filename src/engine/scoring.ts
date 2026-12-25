import {
  BASE_VALUES,
  BID_VALUES,
  NULL_VALUES,
  RANK,
  TRUMP,
} from './constants.ts';
import { CARD_VALUES } from './constants.ts';
import type { EngineState, ListEntry } from './types.ts';

const LIST_LEN = 9;

export function emptyListEntry(): ListEntry {
  return { s: 0, e: 0, r: false, d: false, g: false };
}

/**
 * XSkat `calc_result` (XSkat.java:4451-4548), minus Bock/Schenken branches
 * that are unreachable in xskat-android 1.7.
 */
export function calcResult(state: EngineState): void {
  state.mes1 = state.mes2 = state.mes3 = state.mes4 = false;
  if (state.trumpf === TRUMP.RAMSCH) {
    ramschResult(state);
    return;
  }
  if (state.trumpf === TRUMP.NULL) {
    const nullIndex = state.revolang ? 4 : (state.ouveang ? 2 : 0) + (state.handsp ? 1 : 0);
    state.spwert = NULL_VALUES[nullIndex];
    if (state.nullv) {
      state.spgew = false;
      state.spwert *= 2;
      state.nspwert = 0;
    } else {
      state.spgew = true;
      state.nspwert = state.spwert;
    }
    for (let i = 0; i < state.kontrastufe; i++) state.spwert *= 2;
    return;
  }

  const b = [0, 0, 0, 0];
  const s = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 12; i++) {
    const c = state.spcards[i];
    if (c < 0) continue;
    if ((c & 7) === RANK.JACK) b[c >> 3] = 1;
    else if (c >> 3 === state.trumpf) s[c & 7] = 1;
  }
  s[RANK.JACK] = s[RANK.NINE];
  s[RANK.NINE] = s[RANK.EIGHT];
  s[RANK.EIGHT] = s[RANK.SEVEN];

  let f = 1;
  while (f < 4 && b[3 - f] === b[3]) f++;
  if (f === 4 && state.trumpf !== TRUMP.GRAND) {
    while (f < 11 && s[f - 4] === b[3]) f++;
  }
  f++;
  if (state.handsp) f++;
  if (state.stsum >= 90 || state.schnang || state.stsum <= 30) f++;
  if (state.schnang) f++;
  if (state.schwz || state.schwang || !state.nullv) f++;
  if (state.schwang) f++;
  if (state.ouveang) f++;
  if (state.spitzeang) f += state.spitzezaehlt;

  state.spwert = f * BASE_VALUES[state.trumpf];
  const bid = state.reizp >= 0 ? BID_VALUES[Math.min(state.reizp, BID_VALUES.length - 1)] : 0;

  const won =
    (state.stsum > 60 &&
      state.spwert >= bid &&
      (state.stsum >= 90 || !state.schnang) &&
      (state.schwz || !state.schwang) &&
      (state.spitzeok || !state.spitzeang)) ||
    state.stich === 1;

  if (won) {
    state.spgew = true;
    state.nspwert = state.spwert;
  } else {
    if (state.spwert < bid) state.mes1 = true;
    else if (state.schnang && state.stsum < 90) state.mes2 = true;
    else if (state.schwang && !state.schwz) state.mes3 = true;
    else if (state.spitzeang && !state.spitzeok) state.mes4 = true;
    state.spgew = false;
    if (state.spwert < bid) {
      const base = BASE_VALUES[state.trumpf];
      state.spwert = (Math.floor((bid - 1) / base) + 1) * base;
    }
    state.spwert *= 2;
    state.nspwert = 0;
  }
  for (let i = 0; i < state.kontrastufe; i++) state.spwert *= 2;
}

/** XSkat `ramsch_result` (XSkat.java:7145-7198). */
export function ramschResult(state: EngineState): void {
  state.stsum = state.rstsum[0];
  state.spieler = 0;
  let maxn = 1;
  if (state.rstsum[1] > state.stsum) {
    state.stsum = state.rstsum[1];
    state.spieler = 1;
  } else if (state.rstsum[1] === state.stsum) {
    state.spieler = 2;
    maxn++;
  }
  if (state.rstsum[2] > state.stsum) {
    state.stsum = state.rstsum[2];
    state.spieler = 2;
    maxn = 1;
  } else if (state.rstsum[2] === state.stsum) {
    state.spieler = 1 - state.spieler;
    maxn++;
  }

  state.spgew = false;
  if (maxn === 3) {
    state.spieler = 0;
    state.spwert = 0;
    state.stsum = 0;
  } else {
    state.spwert = state.stsum;
    if (maxn === 2) {
      state.stsum = 120 - 2 * state.stsum;
      state.spgew = true;
      if (state.options.skatToLoser !== 0) state.spwert += state.rskatsum;
    } else if (state.options.skatToLoser !== 0) {
      state.stsum += state.rskatsum;
      state.spwert += state.rskatsum;
    }
  }
  state.nspwert = 0;

  const takers = (state.rstich[0] ? 1 : 0) + (state.rstich[1] ? 1 : 0) + (state.rstich[2] ? 1 : 0);
  if (takers === 1) {
    state.nspwert = 120;
    state.spwert = 120;
    state.stsum = 120;
    state.spgew = true;
    state.mes2 = true;
  } else if (takers === 2) {
    state.mes1 = true;
    state.spwert *= 2;
  }
  for (let i = 0; i < state.sramschstufe; i++) state.spwert *= 2;
}

/**
 * XSkat `modsum` (XSkat.java:4668-4711): add one list entry to a score table.
 * Returns the signed value posted for column 3 (game list value).
 */
export function applyListEntry(
  sm: number[][],
  gv: number[][],
  entry: ListEntry,
  adjustCounts = true,
): { player: number; value: number; ramsch: boolean; durchmarsch: boolean } {
  const player = entry.s;
  let value = entry.e;
  const ramsch = entry.r;
  const durchmarsch = entry.d;
  if (!entry.g) value = -value;

  if (value <= 0 || !ramsch || durchmarsch) {
    sm[player][0] += value;
    sm[player][2] += value;
    if (adjustCounts && value !== 0) gv[player][value < 0 ? 1 : 0]++;
  }
  if (value < 0) {
    sm[player][1] -= value;
    if (!ramsch) {
      sm[player][2] -= 50;
      sm[(player + 1) % 3][2] += 40;
      sm[(player + 2) % 3][2] += 40;
    }
  } else {
    if (ramsch && !durchmarsch) {
      const l = (player + 1) % 3;
      const r = (player + 2) % 3;
      sm[l][0] -= value;
      sm[r][0] -= value;
      sm[l][2] -= value;
      sm[r][2] -= value;
      if (adjustCounts && value !== 0) {
        gv[l][1]++;
        gv[r][1]++;
      }
    }
    sm[(player + 1) % 3][1] += value;
    sm[(player + 2) % 3][1] += value;
    if (!ramsch && value !== 0) sm[player][2] += 50;
  }
  return { player, value, ramsch, durchmarsch };
}

/** XSkat `update_list` (XSkat.java:4158-4176) with the fixed 9-entry window. */
export function updateList(state: EngineState): void {
  if (state.splstp >= LIST_LEN) {
    applyListEntry(state.splsum, state.sgewoverl, state.splist[0]);
    for (let i = 1; i < state.splstp; i++) state.splist[i - 1] = state.splist[i];
    state.splstp--;
    state.splist[state.splstp] = emptyListEntry();
  }
  const entry: ListEntry = {
    s: state.spieler,
    e: state.spwert,
    r: state.trumpf === TRUMP.RAMSCH,
    d: state.trumpf === TRUMP.RAMSCH && state.stsum === 120 && state.spgew,
    g: state.spgew,
  };
  state.splist[state.splstp] = entry;
  applyListEntry(state.sum, state.cgewoverl, entry);
  state.splstp++;
}

/** Rebuild `sum` and `cgewoverl` from baseline plus the live list window. */
export function rebuildListTotals(state: EngineState): void {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) state.sum[i][j] = state.splsum[i][j];
    for (let j = 0; j < 2; j++) state.cgewoverl[i][j] = state.sgewoverl[i][j];
  }
  for (let i = 0; i < state.splstp; i++) applyListEntry(state.sum, state.cgewoverl, state.splist[i]);
}

export interface ListView {
  rows: Array<{
    entry: ListEntry;
    signedValue: number;
    totals: number[];
    winner: number;
    ramsch: boolean;
    durchmarsch: boolean;
  }>;
  baseline: number[];
  winsLosses: number[][];
}

/** XSkat `list_fun` column-0 view (XSkat.java:7549-7602). */
export function buildListView(state: EngineState): ListView {
  const cur = state.splsum.map((row) => row.slice());
  const cgv = state.sgewoverl.map((row) => row.slice());
  const rows: ListView['rows'] = [];
  for (let i = 0; i < state.splstp; i++) {
    const entry = state.splist[i];
    const res = applyListEntry(cur, cgv, entry);
    const signedValue = res.value > 0 && res.ramsch && !res.durchmarsch ? -res.value : res.value;
    rows.push({
      entry,
      signedValue,
      totals: [cur[0][0], cur[1][0], cur[2][0]],
      winner: res.player,
      ramsch: res.ramsch,
      durchmarsch: res.durchmarsch,
    });
  }
  return {
    rows,
    baseline: [state.splsum[0][0], state.splsum[1][0], state.splsum[2][0]],
    winsLosses: cgv.map((row) => row.slice()),
  };
}

/** XSkat `set_prot` (XSkat.java:4186-4204). */
export function setProtocol(state: EngineState): void {
  const p = state.prot2;
  p.stichgem = state.stich - 1;
  p.spieler = state.spieler;
  p.trumpf = state.trumpf;
  p.gereizt = state.reizp < 0 ? 0 : BID_VALUES[Math.min(state.reizp, BID_VALUES.length - 1)];
  p.gewonn = state.spgew;
  p.augen = state.stsum;
  p.spwert = state.spwert;
  p.handsp = state.handsp;
  p.ehsso = state.revolang
    ? state.handsp
      ? 1
      : 0
    : state.ouveang
      ? state.trumpf === TRUMP.NULL && state.handsp
        ? 5
        : 4
      : state.schwang
        ? 3
        : state.schnang
          ? 2
          : state.handsp
            ? 1
            : 0;
  if (state.trumpf !== TRUMP.RAMSCH) p.sramsch = 0;
  p.savseed = state.savseed;
  p.rotateby = 0;
  p.spitze = state.spitzeang;
  p.revolution = state.revolang;
  p.schenken = 0;
}

export function gameTypeIndex(state: EngineState): number {
  if (state.handsp && state.ouveang) return 3;
  if (state.handsp) return 1;
  if (state.ouveang) return 2;
  return 0;
}

export function recordStatistics(state: EngineState): void {
  if (state.trumpf >= 0 && state.trumpf <= 4) {
    state.pointsStatistic[state.spieler][state.stsum]++;
  }
  if (state.trumpf === TRUMP.RAMSCH) {
    for (let i = 0; i < 3; i++) {
      // Upstream counts the Ramsch loser as lost and the other two as won.
      state.gameStatistic[6][gameTypeIndex(state)][i][i === state.spieler ? 1 : 0]++;
    }
    return;
  }
  // Upstream uses stsum > 60 here even for overbid losses; the PWA records
  // the actual game outcome so a player who was overbid is not credited a win.
  state.gameStatistic[state.trumpf + 1][gameTypeIndex(state)][state.spieler][state.spgew ? 0 : 1]++;
}

/** Card points helper kept here so scoring tests do not depend on browser code. */
export function pointsOfCards(cards: number[]): number {
  let sum = 0;
  for (const c of cards) if (c >= 0) sum += CARD_VALUES[c & 7];
  return sum;
}
