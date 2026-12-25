import type { Options, Phase } from './constants.ts';

export interface ListEntry {
  /** Player index who is charged with the game (declarer, or Ramsch loser). */
  s: number;
  /** Unsigned game value. Sign is derived from `g`. */
  e: number;
  /** Ramsch game. */
  r: boolean;
  /** Ramsch Durchmarsch (one player took every trick). */
  d: boolean;
  /** Game won. */
  g: boolean;
}

export interface Protocol {
  gewonn: boolean;
  handsp: boolean;
  spitze: boolean;
  revolution: boolean;
  stichgem: number;
  spieler: number;
  trumpf: number;
  gereizt: number;
  augen: number;
  spwert: number;
  /** Announcement code: 0 none, 1 Hand, 2 Schneider, 3 Schwarz, 4 Ouvert, 5 Null Hand Ouvert. */
  ehsso: number;
  sramsch: number;
  rotateby: number;
  schenken: number;
  savseed: number;
  anspiel: number[];
  gemacht: number[];
  verdopp: number[];
  stiche: number[][];
  skat: number[][];
}

export interface TrickRecord {
  leader: number;
  cards: number[]; // by play order
  winner: number;
  points: number;
}

export type Prompt =
  | { kind: 'bid-say'; value: number }
  | { kind: 'bid-accept'; value: number; sager: number }
  | { kind: 'hand-choice'; bid: number }
  | { kind: 'discard'; reason: 'declarer' | 'ramsch' }
  | { kind: 'announce'; bid: number; spitzeAvailable: boolean; revolutionAvailable: boolean }
  | { kind: 'declaration-info' }
  | { kind: 'kontra'; doubleKind: 'kontra' | 're'; actor: number; by: number }
  | { kind: 'konre-info'; doubleKind: 'kontra' | 're'; actor: number; by: number }
  | { kind: 'ramsch-offer'; step: number }
  | { kind: 'passout' };

export type EngineEvent =
  | { type: 'deal'; geber: number }
  | { type: 'bid'; player: number; text: string }
  | { type: 'pass'; player: number }
  | { type: 'accept'; player: number }
  | { type: 'declarer'; player: number; bid: number; trumpf: number; hand: boolean }
  | { type: 'discard'; player: number; cards: number[]; reason: 'declarer' | 'ramsch' }
  | { type: 'kontra'; player: number; doubleKind: 'kontra' | 're'; accepted: boolean }
  | { type: 'play'; player: number; card: number }
  | { type: 'trick'; trick: number; winner: number; points: number }
  | { type: 'ramsch-offer'; player: number; action: 'take' | 'push' | 'knock' }
  | { type: 'result'; won: boolean; value: number; declarer: number }
  | { type: 'info'; text: string };

export interface EngineState {
  schema: number;
  options: Options;
  /** XSkat's two 32-bit LCG states: seed[0] for shuffling, seed[1] for AI urges. */
  seed: number[];
  savseed: number;
  cards: number[];
  savecards: number[];
  geber: number;
  hoerer: number;
  sager: number;
  reizp: number;
  saho: boolean;
  maxrw: number[];
  sagte18: boolean[];
  spieler: number;
  spielerm: number;
  ausspl: number;
  vmh: number;
  /** 1-based trick number; 11 after the tenth trick is collected. */
  stich: number;
  stcd: number[];
  trumpf: number;
  handsp: boolean;
  gedr: number;
  drkcd: number;
  /** 0 = normal deal; 1/2/3 = replay with Androido's / my / Androida's cards. */
  replay: number;
  /** Card ids currently selected by the human for putting down. */
  discardSelection: number[];
  discardReason: 'declarer' | 'ramsch';
  /** Undo data for the declaration screen's "Back to Skat". */
  lastDiscardPositions: number[];
  lastDiscardCards: number[];
  schwang: boolean;
  schnang: boolean;
  ouveang: boolean;
  spitzeang: boolean;
  spitzeok: boolean;
  revolang: boolean;
  revolution: boolean;
  spgew: boolean;
  nullv: boolean;
  schwz: boolean;
  ndichtw: boolean;
  klopfen: boolean;
  klopfm: boolean;
  karobubeanz: boolean;
  mes1: boolean;
  mes2: boolean;
  mes3: boolean;
  mes4: boolean;
  spwert: number;
  nspwert: number;
  stsum: number;
  gstsum: number;
  astsum: number;
  kontrastufe: number;
  ktrsag: number;
  ktrnext: number;
  kontram: number;
  ktrply: number;
  spcards: number[];
  gespcd: number[];
  gespfb: number[];
  hatnfb: number[][];
  inhand: boolean[][];
  inhanddl: boolean[][];
  possi: number[];
  possc: number;
  playcd: number;
  high: number[];
  shigh: number[];
  sort1: number[];
  sort2: number[];
  sortw: number[];
  alternate: number[];
  hintcard: number[];
  butternok: number;
  sptruempfe: number;
  spitzezaehlt: number;
  rstsum: number[];
  rstich: boolean[];
  rskatsum: number;
  ggdurchm: boolean[];
  sramschstufe: number;
  naussplfb: number[];
  nochinfb: number[];
  wirftabfb: boolean[];
  hattefb: boolean[];
  aussplfb: boolean[];
  prot1: Protocol;
  prot2: Protocol;
  /** ["own", "opponent", "balance"] columns for each player. */
  sum: number[][];
  /** [wins, losses] per player. */
  cgewoverl: number[][];
  /** Folded baseline for the current 9-entry list window. */
  splsum: number[][];
  sgewoverl: number[][];
  splist: ListEntry[];
  splstp: number;
  pointsStatistic: number[][];
  gameStatistic: number[][][][];
  phase: Phase;
  prompt: Prompt | null;
  /** Text currently shown in the three speech bubbles. */
  tableTalk: string[];
  /** Played-trick history for the current round, indexed 0..9. */
  tricks: TrickRecord[];
  /** Set for Ramsch Schieberamsch offers. */
  schieberStep: number;
  schieberLog: Array<{ player: number; action: 'take' | 'push' }>;
  /** Non-persisted event queue drained by the UI. */
  events: EngineEvent[];
  /** Incremented on every state mutation so UI can cheaply detect changes. */
  revision: number;
}
