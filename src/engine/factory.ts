import { DEFAULT_OPTIONS, type Options } from './constants.ts';
import { setSeed } from './rng.ts';
import { emptyListEntry } from './scoring.ts';
import type { EngineState, Protocol } from './types.ts';

export function emptyProtocol(): Protocol {
  return {
    gewonn: false,
    handsp: false,
    spitze: false,
    revolution: false,
    stichgem: 0,
    spieler: 0,
    trumpf: -1,
    gereizt: 0,
    augen: 0,
    spwert: 0,
    ehsso: 0,
    sramsch: 0,
    rotateby: 0,
    schenken: 0,
    savseed: 0,
    anspiel: Array(10).fill(0),
    gemacht: Array(10).fill(0),
    verdopp: [0, 0, 0],
    stiche: Array.from({ length: 10 }, () => [0, 0, 0]),
    skat: Array.from({ length: 4 }, () => [0, 0]),
  };
}

function emptyStats() {
  return Array.from({ length: 3 }, () => Array(121).fill(0));
}

function emptyGameStats() {
  return Array.from({ length: 7 }, () =>
    Array.from({ length: 4 }, () =>
      Array.from({ length: 3 }, () => [0, 0]),
    ),
  );
}

/** Build a fresh, JSON-serializable XSkat engine state. */
export function createState(overrides: Partial<Options> = {}, seedValue = Date.now()): EngineState {
  const options: Options = { ...DEFAULT_OPTIONS, ...overrides };
  const seed = [0, 0];
  setSeed(seed, 0, seedValue | 0);
  const fresh = emptyListEntry();
  const state: EngineState = {
    schema: 1,
    options,
    seed,
    savseed: seedValue | 0,
    cards: Array.from({ length: 32 }, (_, i) => i),
    savecards: Array.from({ length: 32 }, (_, i) => i),
    geber: 0,
    hoerer: 1,
    sager: 2,
    reizp: 0,
    saho: true,
    maxrw: [0, 0, 0],
    sagte18: [false, false, false],
    spieler: -1,
    spielerm: -1,
    ausspl: 1,
    vmh: 0,
    stich: 1,
    stcd: [-1, -1, -1],
    trumpf: -1,
    handsp: false,
    gedr: 0,
    drkcd: 0,
    replay: 0,
    discardReason: 'declarer',
    discardSwaps: 0,
    schwang: false,
    schnang: false,
    ouveang: false,
    spitzeang: false,
    spitzeok: false,
    revolang: false,
    revolution: false,
    spgew: false,
    nullv: false,
    schwz: false,
    ndichtw: true,
    klopfen: false,
    klopfm: false,
    karobubeanz: false,
    mes1: false,
    mes2: false,
    mes3: false,
    mes4: false,
    spwert: 0,
    nspwert: 0,
    stsum: 0,
    gstsum: 0,
    astsum: 0,
    kontrastufe: 0,
    ktrsag: -1,
    ktrnext: -1,
    kontram: -1,
    ktrply: -1,
    spcards: Array(12).fill(-1),
    gespcd: Array(32).fill(0),
    gespfb: Array(4).fill(0),
    hatnfb: Array.from({ length: 3 }, () => Array(5).fill(0)),
    inhand: Array.from({ length: 4 }, () => Array(8).fill(false)),
    inhanddl: Array.from({ length: 4 }, () => Array(3).fill(false)),
    possi: Array(10).fill(0),
    possc: 0,
    playcd: 0,
    high: [-1, -1, -1, -1, -1],
    shigh: [-1, -1, -1, -1, -1],
    sort1: [0, 0, 0],
    sort2: [0, 0, 0],
    sortw: [0, 1, 2, 3],
    alternate: [options.alternateSort, options.alternateSort, options.alternateSort],
    hintcard: [-1, -1],
    butternok: 0,
    sptruempfe: 0,
    spitzezaehlt: 0,
    rstsum: [0, 0, 0],
    rstich: [false, false, false],
    rskatsum: 0,
    ggdurchm: [false, false, false],
    sramschstufe: 0,
    naussplfb: [-1, -1, -1],
    nochinfb: [8, 8, 8, 8],
    wirftabfb: [false, false, false, false],
    hattefb: [false, false, false, false],
    aussplfb: [false, false, false, false],
    prot1: emptyProtocol(),
    prot2: emptyProtocol(),
    sum: Array.from({ length: 3 }, () => [0, 0, 0]),
    cgewoverl: Array.from({ length: 3 }, () => [0, 0]),
    splsum: Array.from({ length: 3 }, () => [0, 0, 0]),
    sgewoverl: Array.from({ length: 3 }, () => [0, 0]),
    splist: Array.from({ length: 9 }, () => ({ ...fresh })),
    splstp: 0,
    pointsStatistic: emptyStats(),
    gameStatistic: emptyGameStats(),
    phase: 'idle',
    prompt: null,
    tableTalk: ['', '', ''],
    tricks: [],
    schieberStep: 0,
    schieberLog: [],
    events: [],
    revision: 0,
  };
  return state;
}
