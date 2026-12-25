// XSkat PWA — port of XSkat Android 1.7 by Gunter Gerhardt.
// Constants below mirror XSkat.java (card encoding, bidding ladder, values).

export const NUM_PLAYERS = 3;
export const HAND_SIZE = 10;

// Card rank indices within a suit. Order is XSkat's internal order, not gap order.
export const RANK = {
  ACE: 0,
  TEN: 1,
  KING: 2,
  QUEEN: 3,
  JACK: 4,
  NINE: 5,
  EIGHT: 6,
  SEVEN: 7,
};

export const RANK_NAMES = ['A', '10', 'K', 'Q', 'J', '9', '8', '7'] as const;

// trumpf encoding
export const TRUMP = {
  NULL: -1,
  DIAMONDS: 0,
  HEARTS: 1,
  SPADES: 2,
  CLUBS: 3,
  GRAND: 4,
  RAMSCH: 5,
} as const;

export const SUIT_KEYS = ['diamonds', 'hearts', 'spades', 'clubs'] as const;

// Points by rank: A, 10, K, Q, J, 9, 8, 7
export const CARD_VALUES: number[] = [11, 10, 4, 3, 2, 0, 0, 0];

// Base game values: Diamonds, Hearts, Spades, Clubs, Grand
export const BASE_VALUES: number[] = [9, 10, 11, 12, 24];

// Null game values: Null, Null Hand, Null Ouvert, Null Ouvert Hand, Null Revolution
export const NULL_VALUES: number[] = [23, 35, 46, 59, 92];

// Full XSkat bidding ladder. 999 is the sentinel only.
export const BID_VALUES: number[] = [
  18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55,
  59, 60, 63, 66, 70, 72, 77, 80, 81, 84, 88, 90, 96, 99, 100, 108, 110,
  117, 120, 121, 126, 130, 132, 135, 140, 143, 144, 150, 153, 154, 156,
  160, 162, 165, 168, 170, 171, 176, 180, 187, 189, 190, 192, 198, 200,
  204, 207, 209, 210, 216, 220, 228, 240, 264, 999,
];

// AI helper tables from XSkat.java
export const RSWERT: number[] = [0, 0, 4, 5, 0, 3, 2, 1];
export const GGDMW: number[] = [7, 6, 5, 0, 4, 1, 2, 3];

// XSkat uses these markers in its discard predicate table.
export const LUSCHE = -3;
export const DAMELUSCHE = -2;
export const IGNO = -1;

export const PLAYER_IDS = [0, 1, 2] as const;
export const PLAYER_KEYS = ['you', 'androido', 'androida'] as const;

export type PlayerId = 0 | 1 | 2;
export type Language = 'de' | 'en';
export type DeckStyle = 'tournament' | 'french' | 'german';
export type FaceStyle = 'BDK' | 'JQK' | 'UOK';

export interface Options {
  language: Language;
  /** -4 (--) to 0 (++). Applied to all computer players, exactly like XSkat. */
  strength: number;
  /** 2 = slow, 0 = normal, -2 = fast. */
  animSpeed: number;
  deckStyle: DeckStyle;
  faceStyle: FaceStyle;
  /** 0 = sequential, 1 = alternating (seating/table order in XSkat). */
  alternateSort: number;
  /** 0 = off, 1 = only after all pass, 2 = always. */
  ramschMode: 0 | 1 | 2;
  /** 0 = off, 1 = always, 2 = only players who bid. */
  kontraMode: 0 | 1 | 2;
  /** Schieberamsch: every player may pick up the Skat before Ramsch. */
  schieberamsch: boolean;
  /** 0 = Skat goes to last-trick winner, 1 = Skat goes to Ramsch loser. */
  skatToLoser: 0 | 1;
  hints: boolean;
  /** 0..101 in tenths of a second; 101 = wait for tap. */
  takeTrickAfter: number;
}

export const DEFAULT_OPTIONS: Options = {
  language: 'en',
  strength: 0,
  animSpeed: 0,
  deckStyle: 'tournament',
  faceStyle: 'JQK',
  alternateSort: 0,
  ramschMode: 0,
  kontraMode: 0,
  schieberamsch: false,
  skatToLoser: 0,
  hints: false,
  takeTrickAfter: 101,
};

/** Phases of the XSkat PWA state machine. */
export type Phase =
  | 'idle'
  | 'bidding'
  | 'hand-choice'
  | 'discard'
  | 'announce'
  | 'declaration'
  | 'kontra'
  | 'ramsch'
  | 'playing'
  | 'trick'
  | 'result'
  | 'passout';

export type Contract =
  | { type: 'null'; hand: boolean; ouvert: boolean; revolution: boolean }
  | { type: 'suit'; suit: 0 | 1 | 2 | 3; hand: boolean; schneider: boolean; schwarz: boolean; ouvert: boolean; spitze: boolean }
  | { type: 'grand'; hand: boolean; schneider: boolean; schwarz: boolean; ouvert: boolean; spitze: boolean }
  | { type: 'ramsch' };

export const suitNameKeys = ['diamonds', 'hearts', 'spades', 'clubs'] as const;
