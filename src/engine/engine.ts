// XSkat PWA — core single-player state machine.
// Rules, bidding ladder, declarations, AI thresholds and settlement follow
// XSkat Android 1.7 by Gunter Gerhardt (see XSkat.java references inline).

import {
  BID_VALUES,
  NULL_VALUES,
  RANK,
  TRUMP,
  type Options,
} from './constants.ts';
import { higher, lowerCard, makeCard, topTrumpCard } from './cards.ts';
import { rndVal, setSeed } from './rng.ts';
import { calcDrueck, calcRw, testNull } from './ai-declare.ts';
import { calcPoss, initNull, makeBest } from './ai-play.ts';
import { compSramsch } from './ai-schieber.ts';
import { emptyProtocol } from './factory.ts';
import {
  calcResult,
  emptyListEntry,
  pointsOfCards,
  recordStatistics,
  setProtocol,
  updateList,
} from './scoring.ts';
import type { EngineEvent, EngineState, Protocol } from './types.ts';

export function left(s: number): number {
  return (s + 1) % 3;
}

export function right(s: number): number {
  return (s + 2) % 3;
}

export interface AnnounceChoice {
  trumpf: -1 | 0 | 1 | 2 | 3 | 4;
  schneider: boolean;
  schwarz: boolean;
  ouvert: boolean;
  revolution: boolean;
  spitze?: boolean;
}

export type AnnounceError = 'state' | 'hand-only' | 'overbid' | 'spitze-invalid';

function touch(state: EngineState): void {
  state.revision++;
}

function emit(state: EngineState, event: EngineEvent): void {
  state.events.push(event);
}

function cloneProtocol(p: Protocol): Protocol {
  return JSON.parse(JSON.stringify(p)) as Protocol;
}

function swapCards(state: EngineState, i: number, j: number): void {
  const h = state.cards[i];
  state.cards[i] = state.cards[j];
  state.cards[j] = h;
}

/** XSkat `save_skat(i)` (XSkat.java:4146-4153). */
function saveSkat(state: EngineState, slot: number): void {
  if (lowerCard(state.cards[31], state.cards[30], 0, state.trumpf, state.sortw)) {
    swapCards(state, 31, 30);
  }
  state.prot2.skat[slot][0] = state.cards[30];
  state.prot2.skat[slot][1] = state.cards[31];
}

/** XSkat `sort(sn)` (XSkat.java:3400-3467). */
function sortHand(state: EngineState, sn: number): void {
  const f = sn * 10;
  const cards = state.cards;
  state.sortw[0] = 0;
  state.sortw[1] = 1;
  state.sortw[2] = 2;
  state.sortw[3] = 3;
  if (state.alternate[sn] !== 0) {
    const hatfb = [false, false, false, false];
    for (let i = f; i < f + 10; i++) {
      if (cards[i] >= 0 && ((cards[i] & 7) !== RANK.JACK || state.sort2[sn] !== 0)) {
        hatfb[cards[i] >> 3] = true;
      }
    }
    let firstf = -1;
    if (state.sort2[sn] === 0 && state.trumpf >= 0 && state.trumpf < 4 && hatfb[state.trumpf]) {
      hatfb[state.trumpf] = false;
      firstf = state.trumpf;
    }
    const fbsum = (hatfb[0] ? 1 : 0) + (hatfb[1] ? 1 : 0) + (hatfb[2] ? 1 : 0) + (hatfb[3] ? 1 : 0);
    if ((hatfb[0] || hatfb[1]) && (hatfb[2] || hatfb[3])) {
      if (fbsum === 4) {
        state.sortw[1] = 2;
        state.sortw[2] = 1;
      } else if (fbsum === 3) {
        if (hatfb[0] && hatfb[1]) {
          state.sortw[0] = 0;
          state.sortw[1] = 2;
          state.sortw[2] = 1;
          state.sortw[3] = 1;
        } else {
          state.sortw[2] = 0;
          state.sortw[3] = 2;
          state.sortw[0] = 1;
          state.sortw[1] = 1;
        }
      } else if (fbsum === 2 && firstf > 1) {
        state.sortw[0] = 1;
        state.sortw[1] = 1;
        state.sortw[2] = 0;
        state.sortw[3] = 0;
      }
    }
  }
  const sptz = sn === state.spieler && state.spitzeang && state.sort2[sn] === 0
    ? topTrumpCard(state.trumpf)
    : -2;
  for (let i = f; i < f + 9; i++) {
    for (let j = i + 1; j < f + 10; j++) {
      const shouldSwap = (((cards[j] === sptz
        || lowerCard(cards[i], cards[j], state.sort2[sn], state.trumpf, state.sortw))
        && cards[i] !== sptz) ? 1 : 0) ^ state.sort1[sn];
      if (shouldSwap !== 0) {
        const c = cards[i];
        cards[i] = cards[j];
        cards[j] = c;
      }
    }
  }
  state.sortw[0] = 0;
  state.sortw[1] = 1;
  state.sortw[2] = 2;
  state.sortw[3] = 3;
}

/** XSkat `karobube()` (XSkat.java:4323-4349). */
function detectKarobube(state: EngineState): void {
  state.karobubeanz = false;
  if (state.trumpf < 0 || state.trumpf > 3) return;
  for (let s = 0; s < 3; s++) {
    if (s === state.spieler) continue;
    let n = 0;
    let k = 0;
    for (let i = 0; i < 10; i++) {
      const c = state.cards[10 * s + i];
      if (c < 0) continue;
      if ((c & 7) === RANK.JACK || c >> 3 === state.trumpf) {
        n++;
        if ((c & 7) < RANK.KING) n = 9;
        if (c === makeCard(0, RANK.JACK)) k = 1;
        else if ((c & 7) === RANK.JACK) n = 9;
      }
    }
    if (k !== 0 && n === 2) state.karobubeanz = true;
  }
}

/** XSkat `adjfb(s, v)` (XSkat.java:5984-6004). */
function adjfb(state: EngineState, s: number, v: number): void {
  const fb = [false, false, false, false, false];
  const n = state.handsp && s !== state.spieler ? 12 : 10;
  for (let i = 0; i < n; i++) {
    const c = i < 10 ? state.cards[10 * s + i] : state.prot2.skat[0][i - 10];
    if (c >= 0) {
      if (state.trumpf !== -1 && (c & 7) === RANK.JACK) fb[state.trumpf] = true;
      else fb[c >> 3] = true;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (!fb[i] && state.hatnfb[s][i] !== 1) state.hatnfb[s][i] = v;
  }
}

/** The per-turn public-information bookkeeping from `do_spielen` (XSkat.java:6017-6041). */
function prepareTurnInfo(state: EngineState, s: number): void {
  if (s === state.spieler && state.trumpf !== TRUMP.RAMSCH) {
    adjfb(state, left(state.spieler), 2);
    adjfb(state, right(state.spieler), 2);
    for (let i = 0; i < 5; i++) {
      if (state.hatnfb[left(state.spieler)][i] === 0 || state.hatnfb[right(state.spieler)][i] === 0) {
        if (state.hatnfb[left(state.spieler)][i] === 2) state.hatnfb[left(state.spieler)][i] = 0;
        if (state.hatnfb[right(state.spieler)][i] === 2) state.hatnfb[right(state.spieler)][i] = 0;
      }
    }
  }
  if (state.ouveang) adjfb(state, state.spieler, 1);
}

function resetRoundFields(state: EngineState): void {
  state.prot2 = emptyProtocol();
  state.tricks = [];
  state.stcd = [-1, -1, -1];
  state.vmh = 0;
  state.stich = 1;
  state.sort2 = [0, 0, 0];
  state.sort1 = [0, 0, 0];
  state.alternate = [state.options.alternateSort, state.options.alternateSort, state.options.alternateSort];
  state.schwang = false;
  state.schnang = false;
  state.ouveang = false;
  state.spitzeang = false;
  state.spitzeok = false;
  state.revolang = false;
  state.spgew = false;
  state.nullv = false;
  state.schwz = false;
  state.ndichtw = true;
  state.karobubeanz = false;
  state.mes1 = state.mes2 = state.mes3 = state.mes4 = false;
  state.spwert = 0;
  state.nspwert = 0;
  state.stsum = 0;
  state.gstsum = 0;
  state.astsum = 0;
  state.kontrastufe = 0;
  state.ktrsag = -1;
  state.ktrnext = -1;
  state.kontram = -1;
  state.ktrply = -1;
  state.gedr = 0;
  state.discardSelection = [];
  state.discardReason = 'declarer';
  state.lastDiscardPositions = [];
  state.lastDiscardCards = [];
  state.hintcard = [-1, -1];
  state.sptruempfe = 0;
  state.rstsum = [0, 0, 0];
  state.rstich = [false, false, false];
  state.rskatsum = 0;
  state.ggdurchm = [false, false, false];
  state.sramschstufe = 0;
  state.schieberStep = 0;
  state.schieberLog = [];
  state.spcards = Array(12).fill(-1);
  state.tableTalk = ['', '', ''];
  state.prompt = null;
  state.sagte18 = [false, false, false];
  state.maxrw = [0, 0, 0];
}

function rotateCards(state: EngineState, replay: number): void {
  if (replay === 1) {
    for (let i = 0; i < 10; i++) swapCards(state, i, 10 + i);
    for (let i = 0; i < 10; i++) swapCards(state, 10 + i, 20 + i);
  } else if (replay === 3) {
    for (let i = 0; i < 10; i++) swapCards(state, i, 20 + i);
    for (let i = 0; i < 10; i++) swapCards(state, 20 + i, 10 + i);
  }
}

/**
 * Deal a new round. `replay` is 0 for a normal deal, or 1/2/3 for the
 * XSkat "Nochmal" replay with Androido's / my / Androida's cards.
 */
export function dealRound(state: EngineState, replay = 0): void {
  resetRoundFields(state);
  state.events = [];
  state.replay = replay;
  if (replay !== 0) {
    state.cards = state.savecards.slice();
    const r = state.replay;
    rotateCards(state, r);
    state.geber = left(state.geber + r);
  } else {
    state.geber = left(state.geber);
    for (let i = 0; i < 32; i++) state.cards[i] = i;
    for (let i = 0; i < 32; i++) swapCards(state, i, rndVal(state.seed, 0, 31));
    for (let i = 0; i < 10; i++) swapCards(state, state.geber * 10 + i, i);
    for (let i = 0; i < 10; i++) {
      swapCards(state, (left(state.geber)) * 10 + i, state.geber === 1 ? i : 10 + i);
    }
  }
  state.replay = 0;
  state.hoerer = left(state.geber);
  state.ausspl = state.hoerer;
  state.sager = right(state.geber);
  state.spieler = -1;
  state.trumpf = -1;
  state.handsp = false;
  state.saho = true;
  state.reizp = 0;
  state.sagte18 = [false, false, false];
  state.maxrw = [0, 0, 0];
  state.savecards = state.cards.slice();
  sortHand(state, 0);
  setSeed(state.seed, 1, state.seed[0]);
  state.gespcd = Array(32).fill(0);
  state.gespfb = Array(4).fill(0);
  state.butternok = 0;
  state.hatnfb = Array.from({ length: 3 }, () => Array(5).fill(0));
  state.naussplfb = [-1, -1, -1];
  state.nochinfb = [8, 8, 8, 8];
  state.wirftabfb = [false, false, false, false];
  state.hattefb = [false, false, false, false];
  state.aussplfb = [false, false, false, false];
  emit(state, { type: 'deal', geber: state.geber });

  if (state.options.ramschMode > 1) {
    enterRamsch(state);
    touch(state);
    return;
  }

  for (let sn = 1; sn < 3; sn++) calcRw(state, sn);
  state.phase = 'bidding';
  state.prompt = null;
  updateBiddingPrompt(state);
  touch(state);
}

/** Start a fresh session with dealer 0 (so the first dealer is player 1, as in XSkat). */
export function startSession(state: EngineState): void {
  state.geber = 0;
  dealRound(state, 0);
}

/** Abort the current round and start over with the same list/statistics/options. */
export function newGame(state: EngineState): void {
  state.geber = 0;
  dealRound(state, 0);
}

function updateBiddingPrompt(state: EngineState): void {
  if (state.phase !== 'bidding') {
    state.prompt = null;
    return;
  }
  const value = BID_VALUES[Math.min(state.reizp, BID_VALUES.length - 1)];
  if (state.saho && state.sager === 0) {
    state.prompt = { kind: 'bid-say', value };
  } else if (!state.saho && state.hoerer === 0) {
    state.prompt = { kind: 'bid-accept', value, sager: state.sager };
  } else {
    state.prompt = null;
  }
}

function say(state: EngineState, s: number, value: number): void {
  state.tableTalk[s] = String(value);
  state.sagte18[s] = true;
  emit(state, { type: 'bid', player: s, text: String(value) });
}

function acceptBid(state: EngineState, s: number): void {
  state.tableTalk[s] = '#yes';
  state.sagte18[s] = true;
  emit(state, { type: 'accept', player: s });
}

function passBid(state: EngineState, s: number): void {
  state.tableTalk[s] = '#pass';
  emit(state, { type: 'pass', player: s });
}

function biddingDecision(state: EngineState): void {
  const rw = BID_VALUES[Math.min(state.reizp, BID_VALUES.length - 1)];
  if (state.saho) {
    const max = state.maxrw[state.sager];
    if (max >= rw || (max === 17 && rw === 18)) {
      say(state, state.sager, rw);
      state.saho = false;
      if (state.sager === state.hoerer) {
        winAuction(state, state.sager);
        return;
      }
    } else {
      passBid(state, state.sager);
      if (state.sager === state.hoerer) {
        state.reizp--;
        winAuction(state, state.sager);
        return;
      }
      if (state.sager === state.geber) {
        if (state.reizp !== 0) {
          const winner = state.hoerer;
          state.reizp--;
          winAuction(state, winner);
          return;
        }
        state.sager = state.hoerer;
      } else {
        state.sager = state.geber;
      }
    }
  } else {
    const max = state.maxrw[state.hoerer];
    if (max >= rw) {
      acceptBid(state, state.hoerer);
      state.reizp++;
      state.saho = true;
    } else {
      passBid(state, state.hoerer);
      if (state.sager === state.geber) {
        winAuction(state, state.sager);
        return;
      }
      state.hoerer = state.sager;
      state.sager = state.geber;
      state.reizp++;
      state.saho = true;
    }
  }
  updateBiddingPrompt(state);
  touch(state);
}

/** Human clicks the "say current bid" button. */
export function humanBidSay(state: EngineState): boolean {
  if (state.phase !== 'bidding' || state.prompt?.kind !== 'bid-say') return false;
  state.maxrw[0] = 998;
  biddingDecision(state);
  return true;
}

/** Human accepts the opponent's bid. */
export function humanBidAccept(state: EngineState): boolean {
  if (state.phase !== 'bidding' || state.prompt?.kind !== 'bid-accept') return false;
  state.maxrw[0] = 998;
  biddingDecision(state);
  return true;
}

/** Human passes. */
export function humanBidPass(state: EngineState): boolean {
  if (state.phase !== 'bidding') return false;
  if (state.prompt?.kind !== 'bid-say' && state.prompt?.kind !== 'bid-accept') return false;
  state.maxrw[0] = 0;
  biddingDecision(state);
  return true;
}

function winAuction(state: EngineState, winner: number): void {
  state.spieler = winner;
  state.prompt = null;
  doHandspiel(state);
}

function doHandspiel(state: EngineState): void {
  state.prot2.anspiel[0] = state.ausspl;
  state.prot2.gemacht[0] = -1;
  saveSkat(state, 0);

  if (state.reizp < 0) {
    if (state.options.ramschMode > 0) {
      enterRamsch(state);
      return;
    }
    // Pass-out without Ramsch: record XSkat's zero-value list entry and move on.
    state.stich = 1;
    state.trumpf = TRUMP.GRAND;
    state.spieler = 0;
    state.spwert = 0;
    state.spgew = false;
    state.handsp = false;
    saveSkat(state, 1);
    setProtocol(state);
    state.prot1 = cloneProtocol(state.prot2);
    updateList(state);
    state.phase = 'passout';
    state.prompt = { kind: 'passout' };
    state.tableTalk = ['', '', ''];
    emit(state, { type: 'info', text: '#all-passed' });
    touch(state);
    return;
  }

  state.drkcd = 0;
  state.handsp = false;
  state.stsum = 0;
  state.vmh = 0;
  state.gedr = 0;
  for (let i = 0; i < 10; i++) state.spcards[i] = state.cards[10 * state.spieler + i];
  state.spcards[10] = state.cards[30];
  state.spcards[11] = state.cards[31];
  state.kontrastufe = 0;
  state.ktrsag = -1;
  state.ktrnext = -1;
  state.kontram = -1;
  state.ktrply = -1;
  state.tableTalk = ['', '', ''];

  if (state.spieler === 0) {
    state.phase = 'hand-choice';
    state.prompt = { kind: 'hand-choice', bid: BID_VALUES[state.reizp] };
    touch(state);
    return;
  }
  doHandokAI(state);
}

function doHandokAI(state: EngineState): void {
  calcDrueck(state);
  state.stsum = pointsOfCards([state.cards[30], state.cards[31]]);
  saveSkat(state, 1);
  state.phase = 'declaration';
  state.prompt = { kind: 'declaration-info' };
  state.tableTalk = ['', '', ''];
  emit(state, {
    type: 'declarer',
    player: state.spieler,
    bid: BID_VALUES[state.reizp],
    trumpf: state.trumpf,
    hand: state.handsp,
  });
  touch(state);
}

/** Human answers "Play Hand?" after winning the auction. */
export function chooseHand(state: EngineState, hand: boolean): boolean {
  if (state.phase !== 'hand-choice') return false;
  state.prompt = null;
  if (hand) {
    state.handsp = true;
    state.stsum = pointsOfCards([state.cards[30], state.cards[31]]);
    saveSkat(state, 1);
    enterAnnounce(state);
  } else {
    state.handsp = false;
    enterDiscard(state, 'declarer');
  }
  touch(state);
  return true;
}

function enterAnnounce(state: EngineState): void {
  state.kontrastufe = 0;
  state.ktrsag = -1;
  state.ktrnext = -1;
  state.kontram = -1;
  state.ktrply = -1;
  state.phase = 'announce';
  state.prompt = {
    kind: 'announce',
    bid: BID_VALUES[state.reizp],
    spitzeAvailable: state.spitzezaehlt !== 0,
    revolutionAvailable: state.revolution,
  };
  touch(state);
}

function refreshDiscardHints(state: EngineState): void {
  state.hintcard = [-1, -1];
  if (!state.options.hints) return;
  try {
    const clone = JSON.parse(JSON.stringify(state)) as EngineState;
    clone.options.hints = false;
    calcDrueck(clone);
    if (clone.hintcard[0] >= 0) state.hintcard[0] = clone.hintcard[0];
    if (clone.hintcard[1] >= 0) state.hintcard[1] = clone.hintcard[1];
  } catch {
    // Hints are optional; never let a suggestion failure block the discard.
  }
}

function enterDiscard(state: EngineState, reason: 'declarer' | 'ramsch'): void {
  state.prompt = null;
  state.discardSelection = [];
  state.discardReason = reason;
  state.gedr = 0;
  if (reason === 'declarer') {
    state.trumpf = TRUMP.GRAND;
    refreshDiscardHints(state);
  }
  state.phase = 'discard';
  state.prompt = { kind: 'discard', reason };
  touch(state);
}

/** Toggle a hand card in the human's put-down selection. */
export function toggleDiscardCard(state: EngineState, cardId: number): boolean {
  if (state.phase !== 'discard' || state.prompt?.kind !== 'discard') return false;
  const idx = state.cards.slice(0, 10).indexOf(cardId);
  if (idx < 0) return false;
  const at = state.discardSelection.indexOf(cardId);
  if (at >= 0) {
    state.discardSelection.splice(at, 1);
    touch(state);
    return true;
  }
  if (state.discardSelection.length >= 2) return false;
  state.discardSelection.push(cardId);
  touch(state);
  return true;
}

/**
 * Finish the human discard. Returns null on success or an error code.
 * In Schieberamsch a Jack may not be passed on (XSkat.java:8380-8386).
 */
export function confirmDiscard(state: EngineState): 'state' | 'jack' | null {
  if (state.phase !== 'discard' || state.prompt?.kind !== 'discard') return 'state';
  if (state.discardSelection.length !== 2) return 'state';
  const sel = state.discardSelection.slice();
  if (state.discardReason === 'ramsch' && sel.some((c) => c >= 0 && (c & 7) === RANK.JACK)) {
    return 'jack';
  }
  const positions: number[] = [];
  for (let k = 0; k < 2; k++) {
    const j = state.cards.slice(0, 10).indexOf(sel[k]);
    if (j < 0) return 'state';
    positions.push(j);
    swapCards(state, j, 30 + k);
  }
  state.gedr = 2;
  state.discardSelection = [];
  state.hintcard = [-1, -1];
  state.prompt = null;
  if (state.discardReason === 'ramsch') {
    state.discardReason = 'declarer';
    state.schieberLog.push({ player: 0, action: 'take' });
    emit(state, { type: 'ramsch-offer', player: 0, action: 'take' });
    state.schieberStep++;
    advanceSchieber(state);
    touch(state);
    return null;
  }
  state.lastDiscardPositions = positions;
  state.lastDiscardCards = sel.slice();
  state.stsum = pointsOfCards([state.cards[30], state.cards[31]]);
  saveSkat(state, 1);
  state.gespcd[state.cards[30]] = 1;
  state.gespcd[state.cards[31]] = 1;
  emit(state, { type: 'discard', player: 0, cards: sel, reason: 'declarer' });
  enterAnnounce(state);
  return null;
}

/** XSkat `clickedBack` (XSkat.java:548-557): return to put-down from the declaration screen. */
export function returnToDiscard(state: EngineState): boolean {
  if (state.phase !== 'announce' || state.prompt?.kind !== 'announce') return false;
  if (state.spieler !== 0 || state.handsp) return false;
  if (state.lastDiscardCards.length !== 2 || state.lastDiscardPositions.length !== 2) return false;
  for (let k = 0; k < 2; k++) {
    const wanted = state.lastDiscardCards[k];
    const slot = state.cards[30] === wanted ? 30 : state.cards[31] === wanted ? 31 : -1;
    if (slot < 0) return false;
    const pos = state.lastDiscardPositions[k];
    swapCards(state, pos, slot);
  }
  for (const c of state.lastDiscardCards) state.gespcd[c] = 0;
  state.stsum = 0;
  state.prompt = null;
  state.phase = 'discard';
  state.discardReason = 'declarer';
  state.gedr = 0;
  state.discardSelection = state.lastDiscardCards.slice();
  refreshDiscardHints(state);
  state.prompt = { kind: 'discard', reason: 'declarer' };
  touch(state);
  return true;
}

/** Human submits the contract declaration. Returns an error code or null. */
export function announceContract(state: EngineState, choice: AnnounceChoice): AnnounceError | null {
  if (state.phase !== 'announce' || state.prompt?.kind !== 'announce') return 'state';
  if (choice.trumpf !== TRUMP.NULL && !state.handsp && (choice.schneider || choice.schwarz || choice.ouvert)) {
    return 'hand-only';
  }
  if (choice.trumpf === TRUMP.NULL) {
    const idx = choice.revolution ? 4 : (choice.ouvert ? 2 : 0) + (state.handsp ? 1 : 0);
    const bid = BID_VALUES[state.reizp];
    if (bid > NULL_VALUES[idx]) return 'overbid';
  }
  let spitze = Boolean(choice.spitze) && state.spitzezaehlt !== 0;
  if (spitze && choice.trumpf !== TRUMP.NULL) {
    const top = topTrumpCard(choice.trumpf);
    let holds = false;
    let jacks = 0;
    const count = state.handsp ? 10 : 12;
    for (let i = 0; i < count; i++) {
      const c = i >= 10 ? state.prot2.skat[1][i - 10] : state.cards[i];
      if (c === top) holds = true;
      if (c >= 0 && (c & 7) === RANK.JACK) jacks++;
    }
    if (!holds || (jacks === 4 && choice.trumpf === TRUMP.GRAND)) return 'spitze-invalid';
  }
  if (choice.trumpf === TRUMP.NULL) spitze = false;

  state.prompt = null;
  state.trumpf = choice.trumpf;
  state.spitzeang = spitze;
  state.revolang = choice.revolution;
  state.ouveang = choice.revolution || choice.ouvert;
  state.schwang = (choice.ouvert || choice.schwarz) && choice.trumpf !== TRUMP.NULL;
  state.schnang = (choice.ouvert || choice.schwarz || choice.schneider) && choice.trumpf !== TRUMP.NULL;
  emit(state, {
    type: 'declarer',
    player: 0,
    bid: BID_VALUES[state.reizp],
    trumpf: state.trumpf,
    hand: state.handsp,
  });
  beginKontraPhase(state);
  touch(state);
  return null;
}

/** AI declaration info dialog "Continue". */
export function continueDeclaration(state: EngineState): boolean {
  if (state.phase !== 'declaration' || state.prompt?.kind !== 'declaration-info') return false;
  state.prompt = null;
  beginKontraPhase(state);
  return true;
}

/** XSkat `tr_voll(sn, f)` (XSkat.java:3806-3834): AI Kontra/Re acceptance. */
function trVoll(state: EngineState, sn: number, forRe: boolean): boolean {
  if (state.trumpf === TRUMP.NULL || state.trumpf === TRUMP.GRAND) return forRe;
  let t = 0;
  let a = 0;
  let z = 0;
  const n = [0, 0, 0, 0];
  const ze = [false, false, false, false];
  for (let i = 0; i < 10; i++) {
    const c = state.cards[10 * sn + i];
    if (c < 0) continue;
    if ((c & 7) === RANK.JACK || c >> 3 === state.trumpf) t++;
    else if ((c & 7) === RANK.ACE) a++;
    else if ((c & 7) === RANK.TEN) {
      z++;
      ze[c >> 3] = true;
    } else {
      n[c >> 3]++;
    }
  }
  if (forRe) return t > 7 || (t > 6 && a + z !== 0);
  return (
    (t > 5 || (t > 4 && a + z !== 0) || (t > 3 && a > 2)) &&
    !(t === 4 &&
      ((ze[0] && n[0] === 0) || (ze[1] && n[1] === 0) || (ze[2] && n[2] === 0) || (ze[3] && n[3] === 0)))
  );
}

/**
 * Kontra / Re / Konre phase. Mirrors `di_ansage` + `di_ktrnext`
 * (XSkat.java:7272-7401) for the single-player PWA, resolving computer
 * decisions immediately and stopping only for a human prompt.
 */
function beginKontraPhase(state: EngineState): void {
  state.kontrastufe = 0;
  state.ktrsag = -1;
  state.ktrnext = -1;
  state.kontram = -1;
  state.ktrply = -1;
  let ktr = false;
  if (state.options.kontraMode !== 0) {
    for (let i = 0; i < 3; i++) {
      if (i !== state.spieler && (state.options.kontraMode === 1 || state.sagte18[i])) {
        if (!ktr) {
          ktr = true;
          state.ktrsag = i;
          state.ktrnext = i;
        } else if (
          (state.sagte18[i] && (i === state.sager || i === state.hoerer)) ||
          !state.sagte18[state.ktrsag]
        ) {
          state.ktrsag = i;
        } else {
          state.ktrnext = i;
        }
      }
    }
  }
  if (!ktr) {
    startPlay(state);
    return;
  }
  askKontra(state, state.ktrsag);
}

function askKontra(state: EngineState, sn: number): void {
  state.ktrply = sn;
  state.ktrsag = sn;
  if (sn === 0) {
    state.phase = 'kontra';
    state.prompt = { kind: 'kontra', doubleKind: 'kontra', actor: 0, by: sn };
    touch(state);
    return;
  }
  const accepted = trVoll(state, sn, false);
  emit(state, { type: 'kontra', player: sn, doubleKind: 'kontra', accepted });
  if (accepted) acceptKontra(state, sn);
  else declineKontra(state, sn);
}

function acceptKontra(state: EngineState, sn: number): void {
  state.kontrastufe = 1;
  state.kontram = sn;
  askRe(state, sn);
}

function askRe(state: EngineState, kontraBy: number): void {
  state.ktrply = state.spieler;
  if (state.spieler === 0) {
    state.phase = 'kontra';
    state.prompt = { kind: 'kontra', doubleKind: 're', actor: 0, by: kontraBy };
    touch(state);
    return;
  }
  const accepted = trVoll(state, state.spieler, true);
  emit(state, { type: 'kontra', player: state.spieler, doubleKind: 're', accepted });
  if (accepted) acceptRe(state, kontraBy);
  else declineRe(state, kontraBy);
}

function otherOpponent(state: EngineState, kontraBy: number): number {
  return left(kontraBy) === state.spieler ? right(kontraBy) : left(kontraBy);
}

function acceptRe(state: EngineState, kontraBy: number): void {
  state.kontrastufe = 2;
  const other = otherOpponent(state, kontraBy);
  if (other === 0) {
    state.ktrply = 0;
    state.phase = 'kontra';
    state.prompt = { kind: 'konre-info', doubleKind: 're', actor: 0, by: kontraBy };
    touch(state);
  } else {
    finishKontra(state);
  }
}

function declineRe(state: EngineState, kontraBy: number): void {
  const other = otherOpponent(state, kontraBy);
  if (other === 0) {
    state.ktrply = 0;
    state.phase = 'kontra';
    state.prompt = { kind: 'konre-info', doubleKind: 'kontra', actor: 0, by: kontraBy };
    touch(state);
  } else {
    finishKontra(state);
  }
}

function declineKontra(state: EngineState, sn: number): void {
  if (state.ktrnext >= 0 && state.ktrnext !== sn) {
    const next = state.ktrnext;
    state.ktrnext = -1;
    askKontra(state, next);
    return;
  }
  finishKontra(state);
}

function finishKontra(state: EngineState): void {
  state.prompt = null;
  state.ktrply = -1;
  state.phase = 'idle';
  startPlay(state);
}

/** Human answers a pending Kontra, Re, or Konre info prompt. */
export function answerKontra(state: EngineState, accept: boolean): boolean {
  if (state.phase !== 'kontra' || !state.prompt) return false;
  const p = state.prompt;
  if (p.kind === 'konre-info') {
    state.prompt = null;
    finishKontra(state);
    touch(state);
    return true;
  }
  if (p.kind !== 'kontra' || p.actor !== 0) return false;
  emit(state, { type: 'kontra', player: 0, doubleKind: p.doubleKind, accepted: accept });
  state.prompt = null;
  if (p.doubleKind === 'kontra') {
    if (accept) acceptKontra(state, 0);
    else declineKontra(state, 0);
  } else {
    const kontraBy = state.ktrsag;
    if (accept) acceptRe(state, kontraBy);
    else declineRe(state, kontraBy);
  }
  touch(state);
  return true;
}

function startPlay(state: EngineState): void {
  state.prompt = null;
  state.ktrply = -1;
  state.phase = 'playing';
  state.stich = 1;
  state.vmh = 0;
  state.stcd = [-1, -1, -1];
  state.schwz = true;
  state.nullv = false;
  state.spitzeok = false;
  state.hintcard = [-1, -1];
  state.tricks = [];
  state.rstsum = [0, 0, 0];
  state.rstich = [false, false, false];
  state.ggdurchm = [false, false, false];
  state.rskatsum = 0;
  state.butternok = 0;
  state.gstsum = 0;
  state.astsum = 0;
  state.sptruempfe = 0;
  for (let i = 0; i < 10; i++) {
    const c = state.cards[10 * state.spieler + i];
    if (c >= 0 && ((c & 7) === RANK.JACK || c >> 3 === state.trumpf)) state.sptruempfe++;
  }
  detectKarobube(state);
  if (state.trumpf === TRUMP.NULL) initNull(state);
  state.sort1 = [0, 0, 0];
  state.sort2 = [state.trumpf === TRUMP.NULL ? 1 : 0, state.trumpf === TRUMP.NULL ? 1 : 0, state.trumpf === TRUMP.NULL ? 1 : 0];
  state.alternate = [state.options.alternateSort, state.options.alternateSort, state.options.alternateSort];
  for (let sn = 0; sn < 3; sn++) sortHand(state, sn);
  state.tableTalk = ['', '', ''];
  touch(state);
}

function startRamschPlay(state: EngineState): void {
  state.prompt = null;
  state.ktrply = -1;
  state.phase = 'playing';
  state.trumpf = TRUMP.RAMSCH;
  state.spieler = state.geber;
  state.stich = 1;
  state.vmh = 0;
  state.stcd = [-1, -1, -1];
  state.schwz = true;
  state.nullv = false;
  state.spitzeok = false;
  state.hintcard = [-1, -1];
  state.tricks = [];
  state.butternok = 0;
  state.sptruempfe = 0;
  state.sort1 = [0, 0, 0];
  state.sort2 = [0, 0, 0];
  state.alternate = [state.options.alternateSort, state.options.alternateSort, state.options.alternateSort];
  state.prot2.sramsch = state.options.schieberamsch ? 1 : 0;
  state.prot2.trumpf = TRUMP.RAMSCH;
  state.prot2.spieler = state.spieler;
  state.prot2.gereizt = 0;
  saveSkat(state, 1);
  for (let sn = 0; sn < 3; sn++) sortHand(state, sn);
  state.tableTalk = ['', '', ''];
  touch(state);
}

/** XSkat `init_ramsch()` (XSkat.java:6563-6600). */
function enterRamsch(state: EngineState): void {
  state.sramschstufe = 0;
  state.trumpf = TRUMP.RAMSCH;
  state.spieler = state.geber;
  state.reizp = -1;
  state.stich = 1;
  state.handsp = false;
  state.vmh = 0;
  state.ouveang = false;
  state.sort2 = [0, 0, 0];
  state.prot2.sramsch = state.options.schieberamsch ? 1 : 0;
  state.prot2.trumpf = TRUMP.RAMSCH;
  state.prot2.spieler = state.spieler;
  state.prot2.gereizt = 0;
  saveSkat(state, 0);
  state.rstsum = [0, 0, 0];
  state.rstich = [false, false, false];
  state.ggdurchm = [false, false, false];
  state.rskatsum = 0;
  state.schieberStep = 0;
  state.schieberLog = [];
  state.kontrastufe = 0;
  state.ktrsag = -1;
  state.ktrnext = -1;
  state.ktrply = -1;

  if (state.options.schieberamsch) {
    state.phase = 'ramsch';
    state.prompt = null;
    advanceSchieber(state);
  } else {
    startRamschPlay(state);
  }
}

/**
 * Schieberamsch: offer the Skat to each player in XSkat's order
 * (left of dealer, right of dealer, dealer), tracking `vmh` as step 0..2.
 */
function advanceSchieber(state: EngineState): void {
  state.prompt = null;
  if (state.schieberStep >= 3) {
    startRamschPlay(state);
    return;
  }
  const sn = (state.ausspl + state.schieberStep) % 3;
  state.vmh = state.schieberStep;
  state.spieler = sn;
  if (sn === 0) {
    state.phase = 'ramsch';
    state.prompt = { kind: 'ramsch-offer', step: state.schieberStep };
    touch(state);
    return;
  }
  state.phase = 'ramsch';
  touch(state);
}

function schieberCandidate(state: EngineState): number {
  return (state.ausspl + state.schieberStep) % 3;
}

function finishSchieberStep(state: EngineState, action: 'take' | 'push'): void {
  const sn = schieberCandidate(state);
  state.schieberLog.push({ player: sn, action });
  emit(state, { type: 'ramsch-offer', player: sn, action });
  state.schieberStep++;
  advanceSchieber(state);
}

/** Human answers the Schieberamsch "Pick up Skat?" prompt. */
export function humanRamschOffer(state: EngineState, accept: boolean): boolean {
  if (state.phase !== 'ramsch' || state.prompt?.kind !== 'ramsch-offer') return false;
  if (!accept) {
    state.prompt = null;
    finishSchieberStep(state, 'push');
    touch(state);
    return true;
  }
  state.spieler = 0;
  state.vmh = state.schieberStep;
  enterDiscard(state, 'ramsch');
  return true;
}

function finishRound(state: EngineState): void {
  calcResult(state);
  recordStatistics(state);
  setProtocol(state);
  state.prot1 = cloneProtocol(state.prot2);
  updateList(state);
  state.phase = 'result';
  state.prompt = null;
  state.hintcard = [-1, -1];
  state.tableTalk = ['', '', ''];
  emit(state, { type: 'result', won: state.spgew, value: state.spwert, declarer: state.spieler });
  touch(state);
}

/** Human accepts the "all passed" screen and moves to the next deal. */
export function continuePassout(state: EngineState): boolean {
  if (state.phase !== 'passout') return false;
  dealRound(state, 0);
  return true;
}

/** Result screen "Continue": deal the next normal round. */
export function continueAfterResult(state: EngineState): boolean {
  if (state.phase !== 'result') return false;
  dealRound(state, 0);
  return true;
}

/** Result screen "Replay": replay with cards from 1=Androido, 2=me, 3=Androida. */
export function replayAfterResult(state: EngineState, from: 1 | 2 | 3): boolean {
  if (state.phase !== 'result') return false;
  dealRound(state, from);
  return true;
}

/** Menu action: toggle sorting for a Null hand before play. */
export function toggleSortForNull(state: EngineState): boolean {
  if (state.phase === 'playing' || state.phase === 'trick' || state.phase === 'result') return false;
  if (state.trumpf === TRUMP.RAMSCH) return false;
  state.sort2[0] ^= 1;
  if (state.phase !== 'bidding') sortHand(state, 0);
  touch(state);
  return true;
}

/** Menu action: toggle XSkat's alternating suit handling live. */
export function setAlternatingSort(state: EngineState, on: boolean): void {
  state.options.alternateSort = on ? 1 : 0;
  state.alternate = [on ? 1 : 0, on ? 1 : 0, on ? 1 : 0];
  if (state.phase === 'playing' && state.cards.length === 32) {
    for (let sn = 0; sn < 3; sn++) sortHand(state, sn);
  }
  touch(state);
}

/** Clear the running score/list (XSkat "Lösche Spielstand und Liste"). */
export function clearList(state: EngineState): void {
  state.splstp = 0;
  state.splist = Array.from({ length: 9 }, () => emptyListEntry());
  state.splsum = Array.from({ length: 3 }, () => [0, 0, 0]);
  state.sgewoverl = Array.from({ length: 3 }, () => [0, 0]);
  state.sum = Array.from({ length: 3 }, () => [0, 0, 0]);
  state.cgewoverl = Array.from({ length: 3 }, () => [0, 0]);
  touch(state);
}

/** Clear both statistics tables (XSkat delete statistics). */
export function clearStatistics(state: EngineState): void {
  state.pointsStatistic = Array.from({ length: 3 }, () => Array(121).fill(0));
  state.gameStatistic = Array.from({ length: 7 }, () =>
    Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => [0, 0])),
  );
  touch(state);
}

/** Persist a changed option set onto a live state. */
export function applyOptions(state: EngineState, next: Partial<Options>): void {
  state.options = { ...state.options, ...next };
  state.alternate = [
    state.options.alternateSort,
    state.options.alternateSort,
    state.options.alternateSort,
  ];
  touch(state);
}

/** Compute all remaining tricks with XSkat's AI (used for early finishes/tests). */
export function finishRoundWithAI(state: EngineState): void {
  let guard = 0;
  while (state.phase === 'playing' && guard++ < 100) {
    prepareTurnInfo(state, currentActor(state));
    calcPoss(state, currentActor(state));
    makeBest(state, currentActor(state));
    const idx = state.possi[state.playcd] ?? state.possi[0];
    commitCard(state, currentActor(state), idx, true);
  }
  while (state.phase === 'trick' && guard++ < 120) collectTrick(state);
}

export function currentActor(state: EngineState): number {
  return (state.ausspl + state.vmh) % 3;
}

function resolveTrick(state: EngineState): void {
  const trickIndex = state.stich - 1;
  const leader = state.ausspl;
  state.prot2.anspiel[trickIndex] = leader;
  state.prot2.stiche[trickIndex][leader] = state.stcd[0];
  state.prot2.stiche[trickIndex][left(leader)] = state.stcd[1];
  state.prot2.stiche[trickIndex][right(leader)] = state.stcd[2];
  if (state.trumpf === TRUMP.NULL) nullStich(state);

  let offset: number;
  if (higher(state.stcd[0], state.stcd[1], state.trumpf)) {
    offset = higher(state.stcd[0], state.stcd[2], state.trumpf) ? 0 : 2;
  } else {
    offset = higher(state.stcd[1], state.stcd[2], state.trumpf) ? 1 : 2;
  }
  state.ausspl = (leader + offset) % 3;
  state.prot2.gemacht[trickIndex] = state.ausspl;
  if (
    state.spitzeang &&
    state.stich === 10 &&
    state.ausspl === state.spieler &&
    state.stcd[offset] === topTrumpCard(state.trumpf)
  ) {
    state.spitzeok = true;
  }
  if (state.trumpf === TRUMP.RAMSCH) {
    ramschStich(state, leader);
    return;
  }
  const pts = pointsOfCards(state.stcd);
  if (state.stich === 1 && !state.handsp) state.astsum += state.stsum;
  if (state.spieler === state.ausspl) {
    if (state.butternok === 1) state.butternok = 2;
    state.stsum += pts;
    state.astsum += pts;
    state.nullv = true;
  } else {
    if (state.butternok !== 2) state.butternok = 0;
    state.gstsum += pts;
    state.schwz = false;
  }
  state.tricks[trickIndex] = {
    leader,
    cards: state.stcd.slice(),
    winner: state.ausspl,
    points: pts,
  };
}

/** XSkat `null_stich()` (XSkat.java:6372-6390), called before the leader changes. */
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

/** XSkat `ramsch_stich()` (XSkat.java:7128-7143); `ausspl` is already the winner. */
function ramschStich(state: EngineState, leader: number): void {
  const trickIndex = state.stich - 1;
  const pts = pointsOfCards(state.stcd);
  state.rstsum[state.ausspl] += pts;
  state.rstich[state.ausspl] = true;
  state.tricks[trickIndex] = {
    leader,
    cards: state.stcd.slice(),
    winner: state.ausspl,
    points: pts,
  };
  if (state.stich === 10) {
    state.rskatsum = pointsOfCards(state.prot2.skat[1]);
    if (state.options.skatToLoser === 0) state.rstsum[state.ausspl] += state.rskatsum;
  }
  if (
    (state.stcd[0] & 7) === RANK.JACK &&
    (state.stcd[1] & 7) !== RANK.JACK &&
    (state.stcd[2] & 7) !== RANK.JACK
  ) {
    state.ggdurchm = [true, true, true];
  }
}

function commitCard(state: EngineState, s: number, handIndex: number, silent = false): void {
  const card = state.cards[handIndex];
  if (card < 0) return;
  state.stcd[state.vmh] = card;
  state.cards[handIndex] = -1;
  state.gespcd[card] = 2;
  if ((card & 7) !== RANK.JACK) state.gespfb[card >> 3]++;
  state.vmh++;
  state.hintcard = [-1, -1];
  if (!silent) emit(state, { type: 'play', player: s, card });
  if (state.vmh === 3) {
    resolveTrick(state);
    state.phase = 'trick';
    state.prompt = null;
    if (!silent) {
      const tr = state.tricks[state.stich - 1];
      emit(state, { type: 'trick', trick: state.stich, winner: tr.winner, points: tr.points });
    }
  } else {
    state.phase = 'playing';
    state.prompt = null;
  }
  touch(state);
}

/** Ensure the human turn has been prepared exactly once (XSkat runs calc_poss+make_best even for human). */
export function ensureHumanTurnPrepared(state: EngineState): void {
  if (state.phase !== 'playing' || currentActor(state) !== 0) return;
  if (state.hintcard[0] !== -1) return;
  prepareTurnInfo(state, 0);
  calcPoss(state, 0);
  if (state.trumpf === TRUMP.NULL && state.stich === 1) testNull(state, 0);
  if (state.possc > 0) {
    makeBest(state, 0);
    state.hintcard[0] = state.cards[state.possi[state.playcd]];
  }
}

/** Legal cards + optional hint for the human's current turn (for rendering). */
export function getHumanTurnInfo(state: EngineState): { legal: number[]; hint: number | null } {
  if (state.phase !== 'playing' || currentActor(state) !== 0) return { legal: [], hint: null };
  ensureHumanTurnPrepared(state);
  const legal: number[] = [];
  for (let i = 0; i < state.possc; i++) {
    const c = state.cards[state.possi[i]];
    if (c >= 0) legal.push(c);
  }
  return { legal, hint: state.options.hints && state.hintcard[0] >= 0 ? state.hintcard[0] : null };
}

/** Human plays a card from hand (by card id). Returns false if illegal or not their turn. */
export function playHumanCard(state: EngineState, cardId: number): boolean {
  if (state.phase !== 'playing' || currentActor(state) !== 0) return false;
  ensureHumanTurnPrepared(state);
  let handIndex = -1;
  for (let i = 0; i < state.possc; i++) {
    const idx = state.possi[i];
    if (state.cards[idx] === cardId) {
      handIndex = idx;
      break;
    }
  }
  if (handIndex < 0) return false;
  commitCard(state, 0, handIndex);
  return true;
}

/** Collect the completed trick (tap or auto-timer). */
export function collectTrick(state: EngineState): boolean {
  if (state.phase !== 'trick') return false;
  state.stcd = [-1, -1, -1];
  state.vmh = 0;
  state.stich++;
  if (state.stich === 11) {
    finishRound(state);
  } else {
    state.phase = 'playing';
    state.prompt = null;
    state.hintcard = [-1, -1];
    touch(state);
  }
  return true;
}

/** True when the UI should schedule `stepAI` after a pacing delay. */
export function canAutoStep(state: EngineState): boolean {
  if (state.prompt !== null) return false;
  if (state.phase === 'bidding') {
    const actor = state.saho ? state.sager : state.hoerer;
    return actor !== 0;
  }
  if (state.phase === 'ramsch') return true;
  if (state.phase === 'playing') return currentActor(state) !== 0;
  return false;
}

/**
 * Perform exactly one computer action (one bid decision, one Schieberamsch
 * offer, or one card play). Returns false when no computer action is due.
 */
export function stepAI(state: EngineState): boolean {
  if (!canAutoStep(state)) return false;
  if (state.phase === 'bidding') {
    biddingDecision(state);
    return true;
  }
  if (state.phase === 'ramsch') {
    const sn = schieberCandidate(state);
    if (sn === 0) return false;
    state.spieler = sn;
    state.vmh = state.schieberStep;
    const pushed = compSramsch(state, sn);
    finishSchieberStep(state, pushed ? 'push' : 'take');
    return true;
  }
  if (state.phase === 'playing') {
    const s = currentActor(state);
    if (s === 0) return false;
    prepareTurnInfo(state, s);
    calcPoss(state, s);
    makeBest(state, s);
    const idx = state.possi[state.playcd] ?? state.possi[0];
    commitCard(state, s, idx);
    return true;
  }
  return false;
}

/** Drive AI steps until a human prompt, trick collection, or result is reached. */
export function runAuto(state: EngineState, limit = 5000): void {
  let guard = 0;
  while (canAutoStep(state) && guard++ < limit) stepAI(state);
}

/** Drain all queued UI events. */
export function drainEvents(state: EngineState): EngineEvent[] {
  const out = state.events;
  state.events = [];
  return out;
}

export { createState } from './factory.ts';
export type { EngineState, ListEntry } from './types.ts';
