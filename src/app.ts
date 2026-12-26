// XSkat PWA — UI, actions, persistence and PWA hooks.
// Original XSkat, Copyright (C) 2014 Gunter Gerhardt; based on rnauber/xskat-android 1.7.
// Modified for the web by Dr. Richard Nauber with the omp harness / DeepSeek V4.1 Flash, 2026-12-25.

import {
  BID_VALUES,
  NULL_VALUES,
  RANK,
  TRUMP,
  type Language,
  type Options,
} from './engine/constants.ts';
import { lowerCard, topTrumpCard } from './engine/cards.ts';
import {
  announceContract,
  answerKontra,
  applyOptions,
  canAutoStep,
  chooseHand,
  clearList,
  clearStatistics,
  collectTrick,
  confirmDiscard,
  continueAfterResult,
  continueDeclaration,
  continuePassout,
  currentActor,
  drainEvents,
  ensureHumanTurnPrepared,
  getHumanTurnInfo,
  humanBidAccept,
  humanBidPass,
  humanBidSay,
  humanRamschOffer,
  newGame,
  playHumanCard,
  replayAfterResult,
  returnToDiscard,
  startSession,
  stepAI,
  swapDiscardCard,
  toggleSortForNull,
  type AnnounceChoice,
} from './engine/engine.ts';
import { createState } from './engine/factory.ts';
import { buildListView, pointsOfCards } from './engine/scoring.ts';
import type { EngineState, Protocol } from './engine/types.ts';
import {
  contractLabel,
  gameName,
  localizeTalk,
  playerName,
  rankLabel,
  suitGlyphKind,
  suitLabel,
  t,
  type ContractView,
  type TranslationKey,
} from './i18n.ts';
import {
  renderCardBack,
  renderHandCard,
  renderTableCard,
  suitColorClass,
  suitSvg,
} from './ui/cards.ts';
import './styles.css';

const STORAGE_KEY = 'xskat-pwa-state-v1';
const WELCOME_KEY = 'xskat-pwa-welcome-seen-v1';

type Overlay = 'menu' | 'options' | 'list' | 'stats' | 'log' | 'about' | 'replay' | 'lasttrick' | null;
type ConfirmKind = 'new-game' | 'delete-list' | 'delete-stats';

interface AnnounceDraft {
  trumpf: -1 | 0 | 1 | 2 | 3 | 4;
  schneider: boolean;
  schwarz: boolean;
  ouvert: boolean;
  revolution: boolean;
  spitze: boolean;
}

interface UiState {
  overlay: Overlay;
  confirm: ConfirmKind | null;
  statsTab: 'points' | 'games';
  statResolution: 0 | 1 | 2;
  statPlayer: -1 | 0 | 1 | 2;
  logSort: boolean;
  replayFrom: 1 | 2 | 3;
  announce: AnnounceDraft;
  announceError: string | null;
  discardError: string | null;
  discardPickedCard: number;
  toast: { text: string; kind: 'info' | 'success' | 'error'; until: number } | null;
  offline: boolean;
  updateReady: boolean;
  installAvailable: boolean;
  installDismissed: boolean;
  standalone: boolean;
  welcome: boolean;
  lastPhase: string;
  lastPromptKey: string;
  prevTrickCards: number[];
  dealFlash: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let state: EngineState;
let ui: UiState;
let timerId: number | null = null;
let toastTimer: number | null = null;
let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;
let reloadingForUpdate = false;

const ICONS: Record<string, string> = {
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.1" fill="currentColor" stroke="none"/></svg>',
  stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-6"/><path d="M3 20h18"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6"/><path d="M4.8 10A8 8 0 1 1 7.5 18.4"/></svg>',
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>',
  cards: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="12" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>',
  delete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/></svg>',
  newgame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  sort: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"/></svg>',
  history: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>',
};

function icon(name: string, className = ''): string {
  const body = ICONS[name] ?? ICONS.info;
  return body.replace('<svg ', `<svg class="icon ${className}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" `);
}

function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: the game still works for this session.
  }
}

function freshUi(): UiState {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return {
    overlay: null,
    confirm: null,
    statsTab: 'points',
    statResolution: 2,
    statPlayer: -1,
    logSort: false,
    replayFrom: 2,
    announce: { trumpf: 3, schneider: false, schwarz: false, ouvert: false, revolution: false, spitze: false },
    announceError: null,
    discardError: null,
    discardPickedCard: -1,
    toast: null,
    offline: !navigator.onLine,
    updateReady: false,
    installAvailable: false,
    installDismissed: false,
    standalone,
    welcome: false,
    lastPhase: '',
    lastPromptKey: '',
    prevTrickCards: [],
    dealFlash: false,
  };
}

function loadState(fallback: EngineState): EngineState | null {
  const raw = safeGet(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<EngineState> | null;
    if (!parsed || parsed.schema !== 1) return null;
    if (!Array.isArray(parsed.cards) || parsed.cards.length !== 32) return null;
    const merged = {
      ...fallback,
      ...parsed,
      options: { ...fallback.options, ...(parsed.options ?? {}) },
      events: [],
    } as EngineState;
    // Guard nested structures; a partially corrupt save should not brick the app.
    if (!Array.isArray(merged.sum)) merged.sum = fallback.sum;
    if (!Array.isArray(merged.cgewoverl)) merged.cgewoverl = fallback.cgewoverl;
    if (!Array.isArray(merged.splsum)) merged.splsum = fallback.splsum;
    if (!Array.isArray(merged.sgewoverl)) merged.sgewoverl = fallback.sgewoverl;
    if (!Array.isArray(merged.splist)) merged.splist = fallback.splist;
    if (!Array.isArray(merged.pointsStatistic)) merged.pointsStatistic = fallback.pointsStatistic;
    if (!Array.isArray(merged.gameStatistic)) merged.gameStatistic = fallback.gameStatistic;
    if (!Array.isArray(merged.tableTalk)) merged.tableTalk = ['', '', ''];
    if (!Array.isArray(merged.tricks)) merged.tricks = [];
    if (!merged.prot1 || !Array.isArray(merged.prot1.stiche)) merged.prot1 = fallback.prot1;
    if (!merged.prot2 || !Array.isArray(merged.prot2.stiche)) merged.prot2 = fallback.prot2;
    if (merged.phase === 'idle') startSession(merged);
    return merged;
  } catch {
    return null;
  }
}

function saveState(): void {
  try {
    const { events, ...rest } = state;
    void events;
    safeSet(STORAGE_KEY, JSON.stringify({ ...rest, events: [] }));
  } catch {
    // Ignore serialization failure; next action will retry.
  }
}

function defaultLanguage(): 'de' | 'en' {
  return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

function initState(): void {
  const fallback = createState({ language: defaultLanguage() }, Date.now());
  const loaded = loadState(fallback);
  if (loaded) {
    state = loaded;
    ui = freshUi();
    ui.welcome = false;
  } else {
    state = fallback;
    ui = freshUi();
    startSession(state);
    ui.welcome = safeGet(WELCOME_KEY) === null;
    saveState();
  }
}

function promptKey(s: EngineState): string {
  return `${s.phase}:${s.prompt ? JSON.stringify(s.prompt) : ''}`;
}

function initAnnounceDraft(): void {
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 10; i++) {
    const c = state.cards[i];
    if (c >= 0 && (c & 7) !== RANK.JACK) counts[c >> 3]++;
  }
  // XSkat `di_spiel` starts with Clubs and only replaces on strictly more cards.
  let best = 3;
  for (let i = 2; i >= 0; i--) if (counts[i] > counts[best]) best = i;
  ui.announce = {
    trumpf: best as 0 | 1 | 2 | 3,
    schneider: false,
    schwarz: false,
    ouvert: false,
    revolution: false,
    spitze: false,
  };
  ui.announceError = null;
}

function syncUiWithState(): void {
  const pk = promptKey(state);
  if (state.phase === 'announce' && ui.lastPhase !== 'announce') initAnnounceDraft();
  if (state.phase === 'discard' && ui.lastPhase !== 'discard') {
    ui.discardError = null;
    ui.discardPickedCard = -1;
  }
  if (state.phase !== 'discard') ui.discardPickedCard = -1;
  if (pk !== ui.lastPromptKey) {
    ui.announceError = null;
    ui.discardError = null;
  }
  if (state.phase === 'result' || state.phase === 'passout') {
    ui.announceError = null;
    ui.discardError = null;
  }
  ui.lastPhase = state.phase;
  ui.lastPromptKey = pk;
}

function closeOverlay(): void {
  ui.overlay = null;
  ui.confirm = null;
  ui.statsTab = 'points';
  render();
  schedule();
}

function openOverlay(name: Overlay): void {
  clearTimer();
  ui.overlay = name;
  ui.confirm = null;
  render();
}

function closeConfirm(): void {
  ui.confirm = null;
  render();
}

function toast(text: string, kind: 'info' | 'success' | 'error' = 'info', ttl = 3200): void {
  ui.toast = { text, kind, until: Date.now() + ttl };
  window.clearTimeout(toastTimer ?? undefined);
  toastTimer = window.setTimeout(() => {
    toastTimer = null;
    if (ui.toast && Date.now() >= ui.toast.until) {
      ui.toast = null;
      render();
    }
  }, ttl + 80);
}

function afterEngineChange(): void {
  const events = drainEvents(state);
  if (events.some((e) => e.type === 'deal')) {
    ui.dealFlash = true;
    ui.prevTrickCards = [];
  }
  syncUiWithState();
  saveState();
  render();
  schedule();
}

function clearTimer(): void {
  window.clearTimeout(timerId ?? undefined);
  timerId = null;
}

function aiDelay(): number {
  const speed = state.options.animSpeed;
  const base = speed === -2 ? 170 : speed === 2 ? 760 : 400;
  return state.phase === 'bidding' ? base + 90 : base;
}

function schedule(): void {
  clearTimer();
  if (ui.welcome || ui.overlay || ui.confirm) return;
  if (canAutoStep(state)) {
    timerId = window.setTimeout(() => {
      timerId = null;
      if (ui.welcome || ui.overlay || ui.confirm) return;
      const acted = stepAI(state);
      if (acted) afterEngineChange();
      else schedule();
    }, aiDelay());
    return;
  }
  if (state.phase === 'trick' && state.options.takeTrickAfter < 101) {
    const ms = Math.max(120, state.options.takeTrickAfter * 10);
    timerId = window.setTimeout(() => {
      timerId = null;
      if (ui.welcome || ui.overlay || ui.confirm) return;
      if (collectTrick(state)) afterEngineChange();
    }, ms);
  }
}

// ---------------------------------------------------------------------------
// View helpers
// ---------------------------------------------------------------------------

function lang(): Language {
  return state.options.language;
}

function setLanguage(next: Language): void {
  if (next !== 'de' && next !== 'en') return;
  const currentFace = state.options.faceStyle;
  const faceStyle = currentFace === 'JQK' && next === 'de'
    ? 'BDK'
    : currentFace === 'BDK' && next === 'en'
      ? 'JQK'
      : currentFace;
  applyOptions(state, { language: next, faceStyle });
}

function syncDocumentLanguage(): void {
  const L = lang();
  document.documentElement.lang = L;
  document.title = t(L, 'pageTitle');
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', t(L, 'pageDescription'));
}

function contractKnown(): boolean {
  return ['declaration', 'kontra', 'playing', 'trick', 'result', 'ramsch'].includes(state.phase);
}

/** Auction winner, or null before the auction resolves and during Ramsch. */
function declarerPlayer(): number | null {
  if (state.trumpf === TRUMP.RAMSCH) return null;
  if (!['hand-choice', 'discard', 'announce', 'declaration', 'kontra', 'playing', 'trick', 'result'].includes(state.phase)) {
    return null;
  }
  return state.spieler >= 0 ? state.spieler : null;
}

function contractView(): ContractView {
  return {
    trumpf: state.trumpf,
    hand: state.handsp,
    schneider: !state.ouveang && !state.schwang && state.schnang,
    schwarz: !state.ouveang && state.schwang,
    ouvert: state.ouveang,
    spitze: state.spitzeang,
    revolution: state.revolang,
  };
}

function contractText(c: ContractView): string {
  return contractLabel(lang(), state.options, c);
}

function contractIcon(trumpf: number, extraClass = ''): string {
  if (trumpf === TRUMP.NULL) return `<span class="glyph-badge ${extraClass}">0</span>`;
  if (trumpf === TRUMP.GRAND) return `<span class="glyph-badge glyph-grand ${extraClass}">G</span>`;
  if (trumpf === TRUMP.RAMSCH) return `<span class="glyph-badge glyph-ramsch ${extraClass}">R</span>`;
  if (trumpf >= 0 && trumpf <= 3) {
    const tone = suitColorClass(state.options.deckStyle, trumpf);
    return `<span class="glyph-suit ${tone} ${extraClass}">${suitSvg(suitGlyphKind(state.options.deckStyle, trumpf))}</span>`;
  }
  return '';
}

function cardLabel(card: number): string {
  if (card < 0) return '';
  return `${suitLabel(lang(), state.options.deckStyle, card >> 3)} ${rankLabel(state.options.faceStyle, card & 7)}`;
}

function thinkingPlayer(): number | null {
  if (state.phase === 'bidding' && !state.prompt) {
    const actor = state.saho ? state.sager : state.hoerer;
    return actor !== 0 ? actor : null;
  }
  if (state.phase === 'ramsch' && !state.prompt) {
    const actor = (state.ausspl + state.schieberStep) % 3;
    return actor !== 0 ? actor : null;
  }
  if (state.phase === 'playing') {
    const actor = currentActor(state);
    return actor !== 0 ? actor : null;
  }
  return null;
}

function currentBidValue(): number {
  return BID_VALUES[clamp(state.reizp, 0, BID_VALUES.length - 1)];
}

function phaseStatusKey(): TranslationKey {
  if (state.phase === 'bidding') return 'statusAuction';
  if (state.phase === 'hand-choice') return 'statusHand';
  if (state.phase === 'discard') return 'statusDiscard';
  if (state.phase === 'announce') return 'statusAnnounce';
  if (state.phase === 'declaration') return 'statusDeclaration';
  if (state.phase === 'kontra') return 'statusKontra';
  if (state.phase === 'ramsch') return 'statusRamsch';
  if (state.phase === 'playing' || state.phase === 'trick') return 'statusPlay';
  if (state.phase === 'result') return 'statusResult';
  if (state.phase === 'passout') return 'statusPassout';
  return 'tagline';
}

function playerScore(player: number): number {
  return state.sum[player]?.[0] ?? 0;
}

function formatLogValue(v: number): string {
  return signed(v);
}

function resultMessage(): string {
  const L = lang();
  if (state.trumpf === TRUMP.RAMSCH) {
    if (state.mes1) return t(L, 'resultVirgin');
    if (state.mes2) return t(L, 'resultDurchmarsch');
    return '';
  }
  if (state.mes1) return t(L, 'resultOverbid');
  if (state.mes2) return t(L, 'resultNotSchneider');
  if (state.mes3) return t(L, 'resultNotSchwarz');
  if (state.mes4) return t(L, 'resultSpitzeLost');
  return '';
}

function resultDetail(): string {
  const L = lang();
  if (state.trumpf === TRUMP.NULL) return t(L, 'resultNullGame');
  if (state.trumpf === TRUMP.RAMSCH) return t(L, 'resultRamsch');
  if (state.stich === 1) return '';
  if ((state.spgew && state.schwz) || !state.nullv) return t(L, 'resultSchwarz');
  return t(L, 'resultWithPoints', { n: state.stsum });
}

function resultSignedValue(): number {
  return state.spgew && (state.trumpf !== TRUMP.RAMSCH || state.stsum === 120) ? state.spwert : -state.spwert;
}

function resultNameId(): number | null {
  if (state.trumpf === TRUMP.RAMSCH && state.spwert === 0) return null;
  return state.spieler;
}

function resultHighlights(): number[] {
  if (state.splstp <= 0) return [];
  const entry = state.splist[state.splstp - 1];
  if (!entry || entry.e === 0) return [];
  if (entry.r && entry.g && !entry.d) {
    return [0, 1, 2].filter((p) => p !== entry.s);
  }
  return [entry.s];
}

// ---------------------------------------------------------------------------
// Table rendering
// ---------------------------------------------------------------------------

function renderTopbar(): string {
  const L = lang();
  const offline = ui.offline
    ? `<div class="topbar-status" aria-live="polite"><span class="status-dot offline"></span><span class="topbar-status-text">${esc(t(L, 'offlineReady'))}</span></div>`
    : '<div class="topbar-status" aria-hidden="true"></div>';
  return `
    <header class="topbar">
      <div class="brand" aria-label="XSkat 1.7.3">
        <span class="brand-name">XSKAT</span>
        <span class="brand-version">1.7.3</span>
      </div>
      ${offline}
      <nav class="topbar-actions" aria-label="${esc(t(L, 'menu'))}">
        <button type="button" class="topbar-btn topbar-list-btn" data-action="open-list">${esc(t(L, 'menuList'))}</button>
        <button type="button" class="topbar-btn topbar-stats-btn" data-action="open-stats">${esc(t(L, 'menuStatistics'))}</button>
        <div class="lang-switch" role="group" aria-label="${esc(t(L, 'optionsLanguage'))}">
          <button type="button" class="lang-btn ${L === 'de' ? 'is-active' : ''}" data-action="set-language" data-language="de" aria-pressed="${L === 'de'}" lang="de" title="${esc(t(L, 'languageGerman'))}">DE</button>
          <button type="button" class="lang-btn ${L === 'en' ? 'is-active' : ''}" data-action="set-language" data-language="en" aria-pressed="${L === 'en'}" lang="en" title="${esc(t(L, 'languageEnglish'))}">EN</button>
        </div>
        <button type="button" class="topbar-btn topbar-menu-btn" data-action="open-menu">${esc(t(L, 'menu'))}</button>
      </nav>
    </header>
  `;
}

function modeChips(): string {
  const L = lang();
  const chips: string[] = [];
  if (state.options.ramschMode === 2) chips.push(t(L, 'ramschAlways'));
  else if (state.options.ramschMode === 1) chips.push(`Ramsch: ${t(L, 'ramschAfterPass')}`);
  if (state.options.kontraMode !== 0) chips.push('Kontra');
  if (state.options.schieberamsch) chips.push('Schieberamsch');
  return chips.length ? `(${chips.join(', ')})` : '';
}

function tableTopline(): string {
  const L = lang();
  const dealer = `${t(L, 'dealer')}: ${playerName(L, state.geber)}`;
  const declarer = declarerPlayer();
  let center = '';
  if (contractKnown()) {
    const contract = contractText(contractView());
    if (state.trumpf === TRUMP.RAMSCH) {
      center = `${t(L, 'game')}: ${contract}`;
    } else {
      const parts: string[] = [];
      if (declarer !== null) parts.push(`${t(L, 'declarer')}: ${playerName(L, declarer)}`);
      parts.push(`${t(L, 'game')}: ${contract}`);
      if (state.reizp >= 0) parts.push(`${t(L, 'bidChip')} ${currentBidValue()}`);
      center = parts.join(' · ');
    }
  } else if (declarer !== null) {
    const parts = [
      `${t(L, 'declarer')}: ${playerName(L, declarer)}`,
      t(L, phaseStatusKey()),
    ];
    if (state.reizp >= 0) parts.push(`${t(L, 'bidChip')} ${currentBidValue()}`);
    center = parts.join(' · ');
  } else if (state.phase === 'bidding' || state.phase === 'hand-choice' || state.phase === 'discard' || state.phase === 'announce') {
    const bid = state.reizp >= 0 ? ` · ${t(L, 'bidChip')} ${currentBidValue()}` : '';
    center = `${t(L, phaseStatusKey())}${bid}`;
  } else {
    center = t(L, phaseStatusKey());
  }
  return `
    <div class="table-topline">
      <span class="topline-side">${esc(dealer)}</span>
      <span class="topline-contract">${esc(center)}</span>
      <span class="topline-side topline-right">${esc(modeChips())}</span>
    </div>
  `;
}

function activeSeatClass(player: number): string {
  const biddingTurn = state.phase === 'bidding' && ((state.saho && state.sager === player) || (!state.saho && state.hoerer === player));
  const ramschTurn = state.phase === 'ramsch' && (state.ausspl + state.schieberStep) % 3 === player;
  const playTurn = state.phase === 'playing' && currentActor(state) === player;
  const doubleTurn = state.phase === 'kontra' && !!state.prompt && 'actor' in state.prompt && state.prompt.actor === player;
  return biddingTurn || ramschTurn || playTurn || doubleTurn ? 'is-active' : '';
}

function renderOpponent(player: number): string {
  const L = lang();
  const side = player === 1 ? 'left' : 'right';
  const cardsLeft = state.cards.slice(player * 10, player * 10 + 10).filter((c) => c >= 0).length;
  const talkRaw = state.tableTalk[player] ?? '';
  let talk = talkRaw ? localizeTalk(L, talkRaw) : '';
  const thinking = thinkingPlayer() === player;
  if (!talk && thinking) talk = '...';
  const active = activeSeatClass(player);
  const posLabel = player === 1 ? t(L, 'rearhand') : t(L, 'forehand');
  const dealer = state.geber === player;
  const isDeclarer = declarerPlayer() === player;
  const back = cardsLeft > 0
    ? renderCardBack({ size: 'opp' })
    : '<div class="pc pc-empty pc-opp" aria-hidden="true"></div>';
  const metaItems: string[] = [];
  if (isDeclarer) metaItems.push(`<span class="meta-item meta-declarer">${esc(t(L, 'declarer'))}</span>`);
  metaItems.push(`<span class="meta-item">${cardsLeft} ${esc(t(L, cardsLeft === 1 ? 'card' : 'cards'))}</span>`);
  metaItems.push(`<span class="meta-item">${esc(t(L, 'score'))} ${esc(signed(playerScore(player)))}</span>`);
  if (dealer) metaItems.push(`<span class="meta-item">${esc(t(L, 'dealer'))}</span>`);
  const metaHtml = metaItems.join('<span class="meta-sep" aria-hidden="true">·</span>');
  return `
    <div class="seat seat-${side} ${active}" data-player="${player}">
      <div class="seat-card-wrap ${active ? 'is-marked' : ''}">${back}</div>
      <div class="talk-box ${talk ? 'is-visible' : ''}" aria-live="polite">${esc(talk)}</div>
      <div class="seat-title"><b>${esc(posLabel)}</b> <span>${esc(playerName(L, player))}</span></div>
      <div class="seat-meta">${metaHtml}</div>
    </div>
  `;
}

function skatDisplay(): { cards: number[] | null; revealed: boolean } {
  if (state.phase === 'discard') {
    return { cards: [state.cards[30], state.cards[31]], revealed: true };
  }
  if (state.phase === 'result') {
    return { cards: state.prot1.skat[1], revealed: true };
  }
  if ((state.phase === 'announce' || state.phase === 'kontra') && state.spieler === 0 && !state.handsp && state.trumpf !== TRUMP.RAMSCH) {
    return { cards: [state.cards[30], state.cards[31]], revealed: true };
  }
  return { cards: null, revealed: false };
}

interface TrickView {
  byPlayer: Array<number | null>;
  leader: number | null;
  winner: number | null;
  complete: boolean;
}

function currentTrickView(): TrickView {
  const byPlayer: Array<number | null> = [null, null, null];
  if (state.phase === 'trick') {
    const tr = state.tricks[state.stich - 1];
    if (tr) {
      for (let i = 0; i < 3; i++) byPlayer[(tr.leader + i) % 3] = tr.cards[i];
      return { byPlayer, leader: tr.leader, winner: tr.winner, complete: true };
    }
  }
  if (state.phase === 'playing' && state.vmh > 0) {
    for (let i = 0; i < state.vmh; i++) byPlayer[(state.ausspl + i) % 3] = state.stcd[i];
    return { byPlayer, leader: state.ausspl, winner: null, complete: false };
  }
  return { byPlayer, leader: null, winner: null, complete: false };
}

function centerCaption(): string {
  const L = lang();
  if (state.phase === 'playing') {
    const actor = currentActor(state);
    return actor === 0 ? t(L, 'yourTurn') : t(L, 'bidWaiting', { name: playerName(L, actor) });
  }
  if (state.phase === 'trick') {
    const tr = state.tricks[state.stich - 1];
    if (!tr) return '';
    const auto = state.options.takeTrickAfter < 101;
    return auto
      ? `${t(L, 'trickWonBy', { name: playerName(L, tr.winner), pts: tr.points })} · ${t(L, 'trickAuto')}`
      : t(L, 'trickWonBy', { name: playerName(L, tr.winner), pts: tr.points });
  }
  if (state.phase === 'discard') {
    return state.discardReason === 'ramsch' ? t(L, 'discardRamschSub') : t(L, 'discardDeclarerSub');
  }
  return '';
}

function renderCenter(): string {
  const L = lang();
  const inTrick = state.phase === 'playing' || state.phase === 'trick';
  const prev = new Set(ui.prevTrickCards);
  let cardsHtml = '';
  const nextPrev: number[] = [];
  if (inTrick) {
    const trick = currentTrickView();
    // X11 places cards by seat positions: left opponent, player, right opponent.
    const slots = [1, 0, 2].map((player) => {
      const card = trick.byPlayer[player];
      if (card === null || card === undefined) return '<div class="trick-slot is-empty" aria-hidden="true"></div>';
      nextPrev.push(card);
      const classes = [
        trick.complete && trick.winner === player ? 'is-winner' : '',
        prev.has(card) ? '' : 'card-enter',
      ].filter(Boolean).join(' ');
      return `<div class="trick-slot trick-slot-${player}">${renderTableCard(card, {
        size: 'md',
        faceStyle: state.options.faceStyle,
        deckStyle: state.options.deckStyle,
        language: L,
        extraClass: classes,
      })}</div>`;
    }).join('');
    cardsHtml = `<div class="trick-row" aria-label="${esc(t(L, 'statusTrick'))}">${slots}</div>`;
  } else {
    const skat = skatDisplay();
    const cards = skat.cards;
    const discardPhase = state.phase === 'discard' && state.prompt?.kind === 'discard';
    const target = discardPhase ? (state.drkcd === 1 ? 1 : 0) : -1;
    const c0 = cards
      ? renderTableCard(cards[0], {
          size: 'md',
          faceStyle: state.options.faceStyle,
          deckStyle: state.options.deckStyle,
          language: L,
          extraClass: target === 0 ? 'pc-discard-target' : '',
        })
      : renderCardBack({ size: 'md' });
    const c1 = cards
      ? renderTableCard(cards[1], {
          size: 'md',
          faceStyle: state.options.faceStyle,
          deckStyle: state.options.deckStyle,
          language: L,
          extraClass: target === 1 ? 'pc-discard-target' : '',
        })
      : renderCardBack({ size: 'md' });
    cardsHtml = `<div class="skat-row" aria-label="${esc(t(L, 'skat'))}">${c0}${c1}</div>`;
  }
  ui.prevTrickCards = nextPrev;
  const cap = centerCaption();
  return `<div class="table-center">${cardsHtml}<div class="center-caption ${cap ? '' : 'is-empty'}" aria-live="polite">${esc(cap)}</div></div>`;
}

function visibleHandCards(): number[] {
  return state.cards.slice(0, 10).filter((c) => c >= 0);
}

function renderHand(): string {
  const L = lang();
  const hand = visibleHandCards();
  const isDiscard = state.phase === 'discard' && state.prompt?.kind === 'discard';
  const isHumanTurn = state.phase === 'playing' && currentActor(state) === 0;
  const info = isHumanTurn ? getHumanTurnInfo(state) : { legal: [] as number[], hint: null as number | null };
  const legal = new Set(info.legal);
  const hints = new Set([state.hintcard[0], state.hintcard[1]].filter((c) => c >= 0));
  const cardsHtml = hand.map((card) => {
    const extra: string[] = [];
    let action: 'play-card' | 'discard-card' | undefined;
    let disabled = true;
    if (isDiscard) {
      if (state.options.hints && hints.has(card)) extra.push('is-hint');
      if (ui.discardPickedCard === card) extra.push('is-picked');
      action = 'discard-card';
      disabled = false;
    } else if (isHumanTurn) {
      const allowed = legal.has(card);
      if (!allowed) extra.push('is-illegal');
      if (info.hint === card) extra.push('is-hint');
      action = 'play-card';
      disabled = !allowed;
    } else {
      extra.push('is-inactive');
    }
    return renderHandCard(card, {
      faceStyle: state.options.faceStyle,
      deckStyle: state.options.deckStyle,
      language: L,
      extraClass: extra.join(' '),
      disabled,
      action,
    });
  }).join('');
  const metaLeft = [
    t(L, 'player'),
    ...(declarerPlayer() === 0 ? [t(L, 'declarer')] : []),
    `${t(L, 'score')} ${signed(playerScore(0))}`,
    ...(state.geber === 0 ? [t(L, 'dealer')] : []),
  ].join(' · ');
  return `
    <div class="hand-zone ${ui.dealFlash ? 'deal-flash' : ''}">
      <div class="hand-meta">
        <span class="hand-info">${esc(metaLeft)}</span>
      </div>
      <div class="hand-cards" role="group" aria-label="${esc(t(L, 'hand'))}">${cardsHtml}</div>
    </div>
  `;
}

function renderActionDock(): string {
  const L = lang();
  const p = state.prompt;
  if (state.phase === 'bidding') {
    if (p?.kind === 'bid-say') {
      return `
        <div class="action-dock">
          <button type="button" class="btn btn-primary btn-lg" data-action="bid-say" aria-label="${esc(t(L, 'bidSay', { v: p.value }))}">${p.value}</button>
          <button type="button" class="btn btn-lg" data-action="bid-pass">${esc(t(L, 'bidPass'))}</button>
        </div>`;
    }
    if (p?.kind === 'bid-accept') {
      return `
        <div class="action-dock">
          <button type="button" class="btn btn-primary btn-lg" data-action="bid-accept" aria-label="${esc(t(L, 'bidAccept'))} ${p.value}">${esc(t(L, 'bidAccept'))}</button>
          <button type="button" class="btn btn-lg" data-action="bid-pass">${esc(t(L, 'bidPass'))}</button>
        </div>`;
    }
    return '<div class="action-dock action-dock-quiet"></div>';
  }
  if (state.phase === 'discard' && p?.kind === 'discard') {
    const pickedCount = Math.min(state.discardSwaps, 2);
    const ready = state.discardSwaps >= 2;
    const hintCards = [state.hintcard[0], state.hintcard[1]].filter((c) => c >= 0);
    const hintText = state.options.hints && hintCards.length
      ? `<span class="hint-chip">${esc(t(L, 'discardHint'))}: ${hintCards.map((c) => esc(cardLabel(c))).join(', ')}</span>`
      : '';
    return `
      <div class="action-dock discard-dock">
        <div class="discard-info">
          <b>${esc(t(L, 'discardTitle'))}</b>
          <span class="discard-count ${ready ? 'is-ready' : ''}">${esc(t(L, 'discardPicked', { n: pickedCount }))}</span>
          ${hintText}
          ${ui.discardError ? `<span class="inline-error" role="alert">${esc(ui.discardError)}</span>` : ''}
        </div>
        <div class="discard-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="discard-done" ${ready ? '' : 'disabled'}>${esc(t(L, 'discardDone'))}</button>
        </div>
      </div>`;
  }
  if (state.phase === 'playing') {
    const actor = currentActor(state);
    if (actor === 0 && state.options.hints && state.hintcard[0] >= 0) {
      return `<div class="action-dock"><span class="hint-chip">${esc(t(L, 'discardHint'))}: ${esc(cardLabel(state.hintcard[0]))}</span></div>`;
    }
    return '<div class="action-dock action-dock-quiet"></div>';
  }
  if (state.phase === 'trick') {
    return `
      <div class="action-dock">
        <button type="button" class="btn btn-primary btn-lg" data-action="collect-trick">${esc(t(L, 'collectTrick'))}</button>
      </div>`;
  }
  return '<div class="action-dock action-dock-quiet"></div>';
}

function renderTable(): string {
  const L = lang();
  if (state.phase === 'playing' && currentActor(state) === 0) ensureHumanTurnPrepared(state);
  return `
    <section class="table phase-${esc(state.phase)} ${ui.dealFlash ? 'deal-flash' : ''}" data-action="table-collect" aria-label="${esc(t(L, 'appName'))}">
      ${tableTopline()}
      <div class="table-grid">
        ${renderOpponent(1)}
        ${renderCenter()}
        ${renderOpponent(2)}
      </div>
      ${renderActionDock()}
      ${renderHand()}
    </section>
  `;
}

// ---------------------------------------------------------------------------
// Modals, overlays, and sheets
// ---------------------------------------------------------------------------

function modalShell(content: string, opts: { kind?: string; label?: string; closeAction?: string | null } = {}): string {
  const label = opts.label ?? '';
  const closeBtn = opts.closeAction === null
    ? ''
    : `<button type="button" class="modal-close" data-action="${opts.closeAction ?? 'close-overlay'}" aria-label="${esc(t(lang(), 'close'))}">X</button>`;
  return `
    <div class="modal-layer" data-action="backdrop-close">
      <div class="modal-panel ${opts.kind ?? ''}" role="dialog" aria-modal="true" aria-label="${esc(label)}">
        ${closeBtn}
        ${content}
      </div>
    </div>`;
}

function renderWelcome(): string {
  const L = lang();
  return modalShell(
    `
      <div class="welcome">
        <div class="x11-title">X S K A T<span class="x11-version">1.7.3</span></div>
        <div class="welcome-lang">
          <span class="welcome-lang-label">${esc(t(L, 'optionsLanguage'))}</span>
          <div class="segmented" role="group" aria-label="${esc(t(L, 'optionsLanguage'))}">
            <button type="button" class="seg-btn ${L === 'de' ? 'is-selected' : ''}" data-action="set-language" data-language="de" aria-pressed="${L === 'de'}" lang="de">${esc(t(L, 'languageGerman'))}</button>
            <button type="button" class="seg-btn ${L === 'en' ? 'is-selected' : ''}" data-action="set-language" data-language="en" aria-pressed="${L === 'en'}" lang="en">${esc(t(L, 'languageEnglish'))}</button>
          </div>
        </div>
        <div class="eyebrow">${esc(t(L, 'welcomeEyebrow'))}</div>
        <div class="inset welcome-info">
          <p class="welcome-body">${esc(t(L, 'welcomeBody'))}</p>
        </div>
        <ul class="welcome-features">
          <li>– ${esc(t(L, 'welcomeFeatures1'))}</li>
          <li>– ${esc(t(L, 'welcomeFeatures2'))}</li>
          <li>– ${esc(t(L, 'welcomeFeatures3'))}</li>
        </ul>
        <div class="welcome-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="welcome-start">${esc(t(L, 'welcomeStart'))}</button>
          <button type="button" class="btn" data-action="welcome-about">${esc(t(L, 'welcomeAbout'))}</button>
        </div>
        <p class="welcome-foot">${esc(t(L, 'aboutCopyright'))}<br>${esc(t(L, 'aboutOriginal'))}</p>
      </div>
    `,
    { kind: 'welcome-panel', label: t(L, 'welcomeTitle'), closeAction: null },
  );
}

function confirmCopy(kind: ConfirmKind): { title: string; body: string; confirm: string; danger: boolean } {
  const L = lang();
  if (kind === 'new-game') return { title: t(L, 'newGameConfirmTitle'), body: t(L, 'newGameConfirmBody'), confirm: t(L, 'newGameConfirm'), danger: false };
  if (kind === 'delete-list') return { title: t(L, 'listDeleteTitle'), body: t(L, 'listDeleteBody'), confirm: t(L, 'listDeleteConfirm'), danger: true };
  return { title: t(L, 'statsDeleteTitle'), body: t(L, 'statsDeleteBody'), confirm: t(L, 'statsDeleteConfirm'), danger: true };
}

function renderConfirm(): string {
  const L = lang();
  const kind = ui.confirm ?? 'new-game';
  const copy = confirmCopy(kind);
  return modalShell(
    `
      <div class="confirm-body">
        <div class="eyebrow">${kind === 'new-game' ? esc(t(L, 'menuNewGame')) : esc(t(L, 'delete'))}</div>
        <h2>${esc(copy.title)}</h2>
        <p class="muted">${esc(copy.body)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="confirm-no">${esc(t(L, 'cancel'))}</button>
          <button type="button" class="btn ${copy.danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-yes">${esc(copy.confirm)}</button>
        </div>
      </div>
    `,
    { kind: 'narrow', label: copy.title, closeAction: 'confirm-no' },
  );
}

function renderHandChoiceModal(): string {
  const L = lang();
  const bid = state.prompt?.kind === 'hand-choice' ? state.prompt.bid : currentBidValue();
  return modalShell(
    `
      <div class="decision-modal">
        <div class="eyebrow">${esc(t(L, 'statusHand'))} · ${esc(t(L, 'bidChip'))} ${bid}</div>
        <h2>${esc(t(L, 'handPromptTitle'))}</h2>
        <p>${esc(t(L, 'handPromptBody', { bid }))}</p>
        <p class="muted small">${esc(t(L, 'handPromptNote'))}</p>
        <div class="modal-actions">
          <button type="button" class="btn" data-action="hand-no">${esc(t(L, 'handNo'))}</button>
          <button type="button" class="btn btn-primary btn-lg" data-action="hand-yes">${esc(t(L, 'handYes'))}</button>
        </div>
      </div>
    `,
    { kind: 'narrow', label: t(L, 'handPromptTitle'), closeAction: null },
  );
}

function renderDeclarationInfoModal(): string {
  const L = lang();
  const c = contractView();
  const bid = currentBidValue();
  return modalShell(
    `
      <div class="decision-modal declaration-modal">
        <div class="eyebrow">${esc(t(L, 'declarationTitle', { name: playerName(L, state.spieler) }))}</div>
        <div class="declaration-head">
          <div class="declaration-icon">${contractIcon(c.trumpf)}</div>
          <h2>${esc(contractText(c))}</h2>
        </div>
        <p class="declaration-line">${esc(t(L, 'declarationLine', { name: playerName(L, state.spieler), contract: contractText(c), bid }))}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="declaration-continue">${esc(t(L, 'declarationContinue'))}</button>
        </div>
      </div>
    `,
    { kind: 'narrow', label: t(L, 'declarationTitle', { name: playerName(L, state.spieler) }), closeAction: null },
  );
}

function renderKontraModal(): string {
  const L = lang();
  const p = state.prompt;
  if (!p) return '';
  if (p.kind === 'konre-info') {
    const c = contractView();
    const calls = p.doubleKind === 're' ? t(L, 'konreCallsBoth') : t(L, 'konreCallsKontra');
    return modalShell(
      `
        <div class="decision-modal">
          <div class="eyebrow">${esc(t(L, 'konreInfoTitle'))}</div>
          <div class="declaration-head">
            <div class="declaration-icon">${contractIcon(c.trumpf)}</div>
            <h2>${esc(contractText(c))}</h2>
          </div>
          <p>${esc(t(L, 'konreInfoBody', { name: playerName(L, state.spieler), contract: contractText(c), bid: currentBidValue(), calls }))}</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary btn-lg" data-action="konre-continue">${esc(t(L, 'konreContinue'))}</button>
          </div>
        </div>
      `,
      { kind: 'narrow', label: t(L, 'konreInfoTitle'), closeAction: null },
    );
  }
  if (p.kind !== 'kontra') return '';
  const c = contractView();
  const isKontra = p.doubleKind === 'kontra';
  const title = t(L, isKontra ? 'kontraTitle' : 'reTitle');
  const body = isKontra
    ? t(L, 'kontraBody', { name: playerName(L, state.spieler), contract: contractText(c), bid: currentBidValue() })
    : t(L, 'reBody', { name: playerName(L, p.by) });
  return modalShell(
    `
      <div class="decision-modal">
        <div class="eyebrow">${esc(contractText(c))} · ${esc(t(L, 'bidChip'))} ${currentBidValue()}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(body)}</p>
        <div class="modal-actions">
          <button type="button" class="btn" data-action="kontra-no">${esc(t(L, isKontra ? 'kontraDecline' : 'reDecline'))}</button>
          <button type="button" class="btn btn-primary btn-lg" data-action="kontra-yes">${esc(t(L, isKontra ? 'kontraAccept' : 'reAccept'))}</button>
        </div>
      </div>
    `,
    { kind: 'narrow', label: title, closeAction: null },
  );
}

function renderRamschOfferModal(): string {
  const L = lang();
  const step = state.prompt?.kind === 'ramsch-offer' ? state.prompt.step : state.schieberStep;
  const order = [0, 1, 2].map((s) => (state.ausspl + s) % 3);
  return modalShell(
    `
      <div class="decision-modal">
        <div class="eyebrow">${esc(t(L, 'ramschOfferTitle'))} · ${step + 1}/3</div>
        <h2>${esc(t(L, 'ramschOfferTitle'))}</h2>
        <p>${esc(t(L, 'ramschOfferBody'))}</p>
        <div class="offer-order" aria-label="${esc(t(L, 'schieberOrder'))}">
          ${order.map((p, i) => {
            const log = state.schieberLog[i];
            return `<span class="offer-step ${i === step ? 'is-current' : ''} ${log ? 'is-done' : ''}">${esc(playerName(L, p))}${log ? ` · ${log.action === 'push' ? '↷' : '✓'}` : ''}</span>`;
          }).join('')}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" data-action="ramsch-pass">${esc(t(L, 'ramschPass'))}</button>
          <button type="button" class="btn btn-primary btn-lg" data-action="ramsch-accept">${esc(t(L, 'ramschTake'))}</button>
        </div>
        <p class="muted small">${esc(t(L, 'ramschNote'))}</p>
      </div>
    `,
    { kind: 'narrow', label: t(L, 'ramschOfferTitle'), closeAction: null },
  );
}

function renderPassoutModal(): string {
  const L = lang();
  return modalShell(
    `
      <div class="decision-modal">
        <div class="eyebrow">${esc(t(L, 'statusPassout'))}</div>
        <h2>${esc(t(L, 'passoutTitle'))}</h2>
        <p>${esc(t(L, 'passoutBody'))}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-lg" data-action="passout-continue">${esc(t(L, 'passoutContinue'))}</button>
        </div>
      </div>
    `,
    { kind: 'narrow', label: t(L, 'passoutTitle'), closeAction: null },
  );
}

function renderResultModal(): string {
  const L = lang();
  const c = contractView();
  const msg = resultMessage();
  const nameId = resultNameId();
  const who = nameId === null ? t(L, 'resultNobody') : playerName(L, nameId);
  const verb = state.spgew ? t(L, 'resultWon') : t(L, 'resultLost');
  const detail = resultDetail();
  const value = resultSignedValue();
  const highlights = resultHighlights();
  const bidText = state.trumpf === TRUMP.RAMSCH ? '' : t(L, 'resultBid', { v: currentBidValue() });
  const scoreTiles = [0, 1, 2].map((p) => {
    const hl = highlights.includes(p);
    return `
      <div class="result-score-tile ${hl ? 'is-highlighted' : ''}">
        <span class="tile-name">${esc(playerName(L, p))}</span>
        <span class="tile-score">${esc(signed(playerScore(p)))}</span>
      </div>`;
  }).join('');
  const pointsLine = state.trumpf === TRUMP.NULL
    ? t(L, 'resultNullGame')
    : state.trumpf === TRUMP.RAMSCH
      ? t(L, 'resultRamsch')
      : `${playerName(L, state.spieler)}: ${state.stsum} ${t(L, 'points')} · ${t(L, 'resultOpponents')}: ${120 - state.stsum}`;
  return modalShell(
    `
      <div class="result-panel ${state.spgew ? 'is-win' : 'is-loss'}">
        <div class="result-topline">
          <div class="eyebrow">${esc(t(L, 'statusResult'))}</div>
          <div class="contract-chip">${contractIcon(c.trumpf)}<span>${esc(contractText(c))}</span></div>
        </div>
        ${msg ? `<div class="result-banner">${esc(msg)}</div>` : ''}
        <div class="result-hero">
          <div class="result-verb">${esc(who)} <b>${esc(verb)}</b></div>
          <div class="result-detail">${esc(detail)}${detail ? ' ' : ''}<span class="result-value ${value >= 0 ? 'is-positive' : 'is-negative'}">${esc(t(L, 'resultGameValue', { v: signed(value) }))}</span></div>
          ${bidText ? `<div class="result-bid">${esc(bidText)}</div>` : ''}
        </div>
        ${state.trumpf >= 0 && state.trumpf <= 4 ? `<div class="result-points-line">${esc(pointsLine)}</div>` : ''}
        <div class="result-scores">${scoreTiles}</div>
        <div class="result-actions">
          <button type="button" class="btn" data-action="result-replay">${icon('replay')}<span>${esc(t(L, 'resultReplay'))}</span></button>
          <button type="button" class="btn" data-action="result-log">${icon('book')}<span>${esc(t(L, 'resultLog'))}</span></button>
          <button type="button" class="btn btn-primary btn-lg" data-action="result-continue">${esc(t(L, 'resultContinue'))}</button>
        </div>
      </div>
    `,
    { kind: 'result-modal', label: t(L, 'statusResult'), closeAction: null },
  );
}

function renderAnnounceModal(): string {
  const L = lang();
  const d = ui.announce;
  const bid = currentBidValue();
  const isNull = d.trumpf === TRUMP.NULL;
  const hands = state.handsp;
  const annDisabled = !hands && !isNull;
  const baseVal = isNull
    ? NULL_VALUES[(d.ouvert ? 2 : 0) + (hands ? 1 : 0)]
    : d.trumpf === TRUMP.GRAND
      ? 24
      : 9 + d.trumpf;
  const suitButtons = [0, 1, 2, 3].map((suit) => {
    const selected = d.trumpf === suit;
    return `<button type="button" class="contract-btn ${selected ? 'is-selected' : ''}" data-action="announce-set" data-field="trumpf" data-value="${suit}" aria-pressed="${selected}">
      <span class="contract-btn-icon ${suitColorClass(state.options.deckStyle, suit)}">${suitSvg(suitGlyphKind(state.options.deckStyle, suit))}</span>
      <span class="contract-btn-name">${esc(suitLabel(L, state.options.deckStyle, suit))}</span>
      <span class="contract-btn-sub">${esc(t(L, 'announceValue', { v: 9 + suit }))}</span>
    </button>`;
  }).join('');
  const grandBtn = `<button type="button" class="contract-btn ${d.trumpf === TRUMP.GRAND ? 'is-selected' : ''}" data-action="announce-set" data-field="trumpf" data-value="4" aria-pressed="${d.trumpf === TRUMP.GRAND}">
      <span class="contract-btn-icon">${contractIcon(TRUMP.GRAND)}</span>
      <span class="contract-btn-name">${esc(t(L, 'grand'))}</span>
      <span class="contract-btn-sub">${esc(t(L, 'announceValue', { v: 24 }))}</span>
    </button>`;
  const nullBtn = `<button type="button" class="contract-btn ${isNull ? 'is-selected' : ''}" data-action="announce-set" data-field="trumpf" data-value="-1" aria-pressed="${isNull}">
      <span class="contract-btn-icon">${contractIcon(TRUMP.NULL)}</span>
      <span class="contract-btn-name">${esc(t(L, 'null'))}</span>
      <span class="contract-btn-sub">${hands ? (d.ouvert ? 59 : 35) : d.ouvert ? 46 : 23}</span>
    </button>`;
  const schneiderBtn = `<button type="button" class="toggle-chip ${d.schneider ? 'is-selected' : ''}" data-action="announce-set" data-field="schneider" aria-pressed="${d.schneider}" ${isNull || annDisabled ? 'disabled' : ''}>${esc(t(L, 'schneider'))}</button>`;
  const schwarzBtn = `<button type="button" class="toggle-chip ${d.schwarz ? 'is-selected' : ''}" data-action="announce-set" data-field="schwarz" aria-pressed="${d.schwarz}" ${isNull || annDisabled ? 'disabled' : ''}>${esc(t(L, 'schwarz'))}</button>`;
  const ouvertBtn = `<button type="button" class="toggle-chip ${d.ouvert ? 'is-selected' : ''}" data-action="announce-set" data-field="ouvert" aria-pressed="${d.ouvert}" ${annDisabled && !isNull ? 'disabled' : ''}>${esc(t(L, 'ouvert'))}</button>`;
  const notes = isNull ? t(L, 'announceNullNote') : hands ? t(L, 'announceHandNote') : t(L, 'announceNoHandNote');
  const overbidCls = isNull && bid > baseVal ? 'inline-error' : '';
  return modalShell(
    `
      <div class="announce-panel">
        <div class="eyebrow">${esc(t(L, 'statusAnnounce'))} · ${esc(t(L, 'announceSubtitle', { bid }))}</div>
        <h2>${esc(t(L, 'announceTitle'))}</h2>
        <p class="muted small">${esc(notes)}</p>
        <div class="contract-grid">
          ${suitButtons}
          ${grandBtn}
          ${nullBtn}
        </div>
        <div class="announce-extras ${isNull ? 'is-null' : ''}">
          <div class="announce-extras-label">${esc(t(L, 'optionsVariantsTitle'))}</div>
          <div class="toggle-row">
            ${schneiderBtn}
            ${schwarzBtn}
            ${ouvertBtn}
          </div>
        </div>
        <div class="announce-summary ${overbidCls}">
          <span>${esc(contractLabel(L, state.options, { trumpf: d.trumpf, hand: hands, schneider: d.schneider, schwarz: d.schwarz, ouvert: d.ouvert, spitze: d.spitze, revolution: d.revolution }))}</span>
          <span>${esc(t(L, 'bidChip'))}: <b>${bid}</b></span>
        </div>
        ${ui.announceError ? `<div class="inline-error" role="alert">${esc(ui.announceError)}</div>` : ''}
        <div class="modal-actions announce-actions">
          ${hands ? '<span></span>' : `<button type="button" class="btn btn-ghost" data-action="announce-back">← ${esc(t(L, 'announceBack'))}</button>`}
          <button type="button" class="btn btn-primary btn-lg" data-action="announce-submit">${esc(t(L, 'announcePlay'))}</button>
        </div>
      </div>
    `,
    { kind: 'announce-modal', label: t(L, 'announceTitle'), closeAction: null },
  );
}

function renderEngineModal(): string {
  const p = state.prompt;
  if (state.phase === 'hand-choice') return renderHandChoiceModal();
  if (state.phase === 'declaration' && p?.kind === 'declaration-info') return renderDeclarationInfoModal();
  if (state.phase === 'kontra' && p && (p.kind === 'kontra' || p.kind === 'konre-info')) return renderKontraModal();
  if (state.phase === 'ramsch' && p?.kind === 'ramsch-offer') return renderRamschOfferModal();
  if (state.phase === 'announce' && p?.kind === 'announce') return renderAnnounceModal();
  if (state.phase === 'passout') return renderPassoutModal();
  if (state.phase === 'result') return renderResultModal();
  return '';
}

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------

function overlayHead(eyebrow: string, title: string, subtitle = ''): string {
  return `
    <div class="modal-head">
      <div>
        <div class="eyebrow">${esc(eyebrow)}</div>
        <h2>${esc(title)}</h2>
        ${subtitle ? `<p class="muted small modal-subtitle">${esc(subtitle)}</p>` : ''}
      </div>
    </div>`;
}

function renderMenuOverlay(): string {
  const L = lang();
  const canLast = state.phase === 'playing' && state.stich > 1;
  const canSort = state.phase !== 'playing' && state.phase !== 'trick' && state.phase !== 'result' && state.trumpf !== TRUMP.RAMSCH;
  const sortLabel = state.sort2[0] === 0 ? t(L, 'menuSortForNull') : t(L, 'menuSortNormal');
  const item = (action: string, label: string, extra = '') =>
    `<button type="button" class="menu-item" data-action="${action}" ${extra}>${esc(label)}</button>`;
  const gameItems = [
    item('menu-new-game', t(L, 'menuNewGame')),
    item('menu-options', t(L, 'menuOptions')),
    item('menu-last-trick', t(L, 'menuLastTrick'), canLast ? '' : 'disabled'),
    item('menu-sort', sortLabel, canSort ? '' : 'disabled'),
  ];
  const infoItems = [
    item('open-list', t(L, 'menuList')),
    item('open-stats', t(L, 'menuStatistics')),
    item('open-log', t(L, 'menuLog')),
    item('open-about', t(L, 'menuAbout')),
  ];
  const appItems: string[] = [];
  if (ui.installAvailable && !ui.standalone) appItems.push(item('menu-install', t(L, 'menuInstall')));
  return modalShell(
    `<div class="x11-title">X S K A T<span class="x11-version">1.7.3</span></div>
     <div class="menu-copyright inset">
       <div>${esc(t(L, 'aboutCopyright'))}</div>
       <div>${esc(t(L, 'aboutVersion'))}</div>
     </div>
     <div class="menu-lang-row">
       <span class="menu-section-label">${esc(t(L, 'optionsLanguage'))}</span>
       <div class="segmented" role="group" aria-label="${esc(t(L, 'optionsLanguage'))}">
         <button type="button" class="seg-btn ${L === 'de' ? 'is-selected' : ''}" data-action="set-language" data-language="de" aria-pressed="${L === 'de'}" lang="de">${esc(t(L, 'languageGerman'))}</button>
         <button type="button" class="seg-btn ${L === 'en' ? 'is-selected' : ''}" data-action="set-language" data-language="en" aria-pressed="${L === 'en'}" lang="en">${esc(t(L, 'languageEnglish'))}</button>
       </div>
     </div>
     <div class="menu-section-label">${esc(t(L, 'menuSectionGame'))}</div>
     <div class="menu-list">${gameItems.join('')}</div>
     <div class="menu-section-label">${esc(t(L, 'menuSectionInfo'))}</div>
     <div class="menu-list">${infoItems.join('')}</div>
     ${appItems.length ? `<div class="menu-section-label">${esc(t(L, 'menuSectionApp'))}</div><div class="menu-list">${appItems.join('')}</div>` : ''}
     <div class="menu-foot-note center-text">${esc(t(L, 'menuHintLine'))}</div>
     <div class="modal-actions menu-actions">
       <button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'menuContinue'))}</button>
     </div>`,
    { kind: 'menu-modal narrow', label: t(L, 'menuTitle') },
  );
}

function segmented(field: string, current: string | number, values: Array<{ value: string | number; label: string }>, action = 'option-set'): string {
  return `<div class="segmented">${values.map((v) => `
    <button type="button" class="seg-btn ${String(v.value) === String(current) ? 'is-selected' : ''}" data-action="${action}" data-field="${esc(field)}" data-value="${esc(v.value)}" aria-pressed="${String(v.value) === String(current)}">${esc(v.label)}</button>
  `).join('')}</div>`;
}

function renderOptionsOverlay(): string {
  const L = lang();
  const o = state.options;
  const strength = segmented('strength', o.strength, [
    { value: -4, label: t(L, 'strengthMM') },
    { value: -3, label: t(L, 'strengthM') },
    { value: -2, label: t(L, 'strength0') },
    { value: -1, label: t(L, 'strengthP') },
    { value: 0, label: t(L, 'strengthPP') },
  ]);
  const speed = segmented('animSpeed', o.animSpeed, [
    { value: -2, label: t(L, 'optionsSpeedFast') },
    { value: 0, label: t(L, 'optionsSpeedNormal') },
    { value: 2, label: t(L, 'optionsSpeedSlow') },
  ]);
  const language = segmented('language', o.language, [
    { value: 'de', label: t(L, 'languageGerman') },
    { value: 'en', label: t(L, 'languageEnglish') },
  ]);
  const deck = segmented('deckStyle', o.deckStyle, [
    { value: 'german', label: t(L, 'deckGerman') },
    { value: 'tournament', label: t(L, 'deckTournament') },
    { value: 'french', label: t(L, 'deckFrench') },
  ]);
  const faces = o.deckStyle === 'german'
    ? `<span class="option-value">${esc(t(L, 'optionsFacesGerman'))}</span>`
    : segmented('faceStyle', o.faceStyle, [
        { value: 'BDK', label: 'B, D, K' },
        { value: 'JQK', label: 'J, Q, K' },
        { value: 'UOK', label: 'U, O, K' },
      ]);
  const sort = segmented('alternateSort', o.alternateSort, [
    { value: 0, label: t(L, 'sortSequential') },
    { value: 1, label: t(L, 'sortAlternating') },
  ]);
  const ramsch = segmented('ramschMode', o.ramschMode, [
    { value: 0, label: t(L, 'ramschOff') },
    { value: 1, label: t(L, 'ramschAfterPass') },
    { value: 2, label: t(L, 'ramschAlways') },
  ]);
  const kontra = segmented('kontraMode', o.kontraMode, [
    { value: 0, label: t(L, 'kontraOff') },
    { value: 1, label: t(L, 'kontraOn') },
    { value: 2, label: t(L, 'kontraFrom18') },
  ]);
  const schieber = segmented('schieberamsch', o.schieberamsch ? 1 : 0, [
    { value: 0, label: t(L, 'no') },
    { value: 1, label: t(L, 'yes') },
  ]);
  const skatTo = segmented('skatToLoser', o.skatToLoser, [
    { value: 0, label: t(L, 'skatLastTrick') },
    { value: 1, label: t(L, 'skatLoser') },
  ]);
  const hints = segmented('hints', o.hints ? 1 : 0, [
    { value: 0, label: t(L, 'no') },
    { value: 1, label: t(L, 'yes') },
  ]);
  const takeLabel = o.takeTrickAfter >= 101 ? t(L, 'takeTrickTap') : t(L, 'takeTrickSeconds', { v: (o.takeTrickAfter / 100).toFixed(1) });
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'optionsTitle'), t(L, 'optionsSubtitle'))}
     <div class="options-body">
       <section class="option-section">
         <h3>${esc(t(L, 'optionsStrength'))}</h3>
         ${strength}
         <p class="muted small">${esc(t(L, 'optionsStrengthHint'))}</p>
       </section>
       <section class="option-section">
         <h3>${esc(t(L, 'optionsSpeed'))}</h3>
         ${speed}
       </section>
       <section class="option-section">
         <h3>${esc(t(L, 'optionsLanguage'))}</h3>
         ${language}
       </section>
       <section class="option-section">
         <h3>${esc(t(L, 'optionsCardsTitle'))}</h3>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsDeck'))}</span>${deck}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsFaces'))}</span>${faces}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsSort'))}</span>${sort}</div>
       </section>
       <section class="option-section">
         <h3>${esc(t(L, 'optionsVariantsTitle'))}</h3>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsRamsch'))}</span>${ramsch}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsKontra'))}</span>${kontra}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsSchieber'))}</span>${schieber}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsSkatTo'))}</span>${skatTo}</div>
         <div class="option-row"><span class="option-label">${esc(t(L, 'optionsHints'))}</span>${hints}</div>
         <div class="option-row">
           <span class="option-label">${esc(t(L, 'optionsTakeTrick'))}</span>
           <div class="stepper">
             <button type="button" class="stepper-btn" data-action="take-trick-step" data-delta="-1" aria-label="${esc(t(L, 'previous'))}">−</button>
             <span class="stepper-value">${esc(takeLabel)}</span>
             <button type="button" class="stepper-btn" data-action="take-trick-step" data-delta="1" aria-label="${esc(t(L, 'next'))}">+</button>
           </div>
         </div>
       </section>
     </div>
     <div class="modal-actions options-actions">
       <button type="button" class="btn btn-ghost-danger" data-action="options-new-game">${esc(t(L, 'optionsNewGame'))}</button>
       <span class="flex-spacer"></span>
       <button type="button" class="btn" data-action="options-list">${esc(t(L, 'optionsList'))}</button>
       <button type="button" class="btn btn-primary" data-action="options-done">${esc(t(L, 'optionsDone'))}</button>
     </div>`,
    { kind: 'wide options-modal', label: t(L, 'optionsTitle') },
  );
}

function renderListOverlay(): string {
  const L = lang();
  const view = buildListView(state);
  const currentTotals = [0, 1, 2].map((p) => state.sum[p][0]);
  const rowsHtml = view.rows.map((row, idx) => {
    const entry = row.entry;
    const signedValue = row.signedValue;
    const charged = entry.e === 0
      ? []
      : entry.r && entry.g && !entry.d
        ? [0, 1, 2].filter((p) => p !== entry.s)
        : [entry.s];
    const gameDesc = entry.e === 0
      ? `<span class="list-pass">${esc(t(L, 'pass'))}</span>`
      : `${entry.r ? '<span class="mini-tag">R</span>' : ''}<span class="list-value ${signedValue >= 0 ? 'is-positive' : 'is-negative'}">${esc(formatLogValue(signedValue))}</span>`;
    const cells = [0, 1, 2].map((p) => `<td class="num ${charged.includes(p) ? 'is-changed' : ''}">${esc(signed(row.totals[p]))}</td>`).join('');
    return `<tr class="${entry.e === 0 ? 'is-zero-row' : ''}">
      <td class="game-col"><span class="row-no">${idx + 1}</span>${gameDesc}</td>
      ${cells}
    </tr>`;
  }).join('');
  const wlCells = [0, 1, 2].map((p) => {
    const wins = view.winsLosses[p][0];
    const losses = view.winsLosses[p][1];
    const pct = wins + losses === 0 ? '–' : `${Math.round((wins * 100) / (wins + losses))}%`;
    return `<td class="num"><b>${wins}/${losses}</b><span class="wl-pct">${pct}</span></td>`;
  }).join('');
  const totalCells = [0, 1, 2].map((p) => `<td class="num total-cell">${esc(signed(currentTotals[p]))}</td>`).join('');
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'listTitle'), t(L, 'listSubtitle'))}
     <div class="table-scroll">
       <table class="data-table list-table">
         <thead>
           <tr>
             <th class="game-col">${esc(t(L, 'game'))}</th>
             <th class="num">${esc(playerName(L, 0))}</th>
             <th class="num">${esc(playerName(L, 1))}</th>
             <th class="num">${esc(playerName(L, 2))}</th>
           </tr>
         </thead>
         <tbody>
           ${rowsHtml || `<tr><td colspan="4" class="empty-cell">${esc(t(L, 'listEmpty'))}</td></tr>`}
         </tbody>
         <tfoot>
           <tr class="score-foot"><td>${esc(t(L, 'total'))}</td>${totalCells}</tr>
           <tr class="wl-foot"><td>${esc(t(L, 'listWl'))} · ${esc(t(L, 'listPct'))}</td>${wlCells}</tr>
         </tfoot>
       </table>
     </div>
     <div class="modal-actions">
       <button type="button" class="btn btn-ghost-danger" data-action="list-delete">${icon('delete')}<span>${esc(t(L, 'listDelete'))}</span></button>
       <span class="flex-spacer"></span>
       <button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'continue'))}</button>
     </div>`,
    { kind: 'wide list-modal', label: t(L, 'listTitle') },
  );
}

function rangeLabel(resolution: 0 | 1 | 2, i: number): string {
  const L = lang();
  if (resolution === 2) return String(i);
  if (resolution === 1) return `${i * 10}-${i === 11 ? 120 : i * 10 + 10}`;
  const keys: TranslationKey[] = ['statsRange0', 'statsRange1', 'statsRange2', 'statsRange3', 'statsRange4'];
  return t(L, keys[i]);
}

function pointStatsRows(): Array<{ label: string; total: number; values: number[] }> {
  const res = ui.statResolution;
  const ps = state.pointsStatistic;
  const rows: Array<{ label: string; total: number; values: number[] }> = [];
  if (res === 2) {
    let started = false;
    for (let i = 0; i <= 120; i++) {
      if (i === 1 || i === 119) continue;
      const values = [ps[0][i], ps[1][i], ps[2][i]];
      const total = values[0] + values[1] + values[2];
      if (!started) {
        if (total === 0) continue;
        started = true;
      }
      rows.push({ label: rangeLabel(res, i), total, values });
    }
  } else if (res === 1) {
    for (let i = 0; i < 12; i++) {
      const lo = i * 10;
      const hi = i === 11 ? 120 : lo + 10;
      const values = [0, 0, 0];
      for (let p = 0; p < 3; p++) for (let k = lo; k <= hi && k <= 120; k++) values[p] += ps[p][k];
      rows.push({ label: rangeLabel(res, i), total: values[0] + values[1] + values[2], values });
    }
  } else {
    const bounds = [[0, 30], [31, 60], [61, 89], [90, 118], [120, 120]];
    bounds.forEach(([lo, hi], i) => {
      const values = [0, 0, 0];
      for (let p = 0; p < 3; p++) for (let k = lo; k <= hi; k++) values[p] += ps[p][k];
      rows.push({ label: rangeLabel(res, i), total: values[0] + values[1] + values[2], values });
    });
  }
  return rows;
}

function renderStatsPoints(): string {
  const L = lang();
  const rows = pointStatsRows();
  const totals = [0, 0, 0];
  for (let p = 0; p < 3; p++) for (let k = 0; k <= 120; k++) totals[p] += state.pointsStatistic[p][k];
  const grandTotal = totals[0] + totals[1] + totals[2];
  const resolutionLabel = ui.statResolution === 2 ? t(L, 'statsResFine') : ui.statResolution === 1 ? t(L, 'statsRes10') : t(L, 'statsRes30');
  const rowsHtml = rows.map((r) => `<tr>
      <td class="num">${esc(r.label)}</td>
      <td class="num"><b>${r.total || ''}</b></td>
      ${r.values.map((v) => `<td class="num">${v || ''}</td>`).join('')}
    </tr>`).join('');
  return `
    <div class="stats-panel">
      <div class="stats-tabs" role="tablist">
        <button type="button" class="stats-tab is-selected" role="tab" aria-selected="true" data-action="stats-tab" data-value="points">${esc(t(L, 'statsPoints'))}</button>
        <button type="button" class="stats-tab" role="tab" aria-selected="false" data-action="stats-tab" data-value="games">${esc(t(L, 'statsNextGames'))}</button>
      </div>
      <div class="stats-toolbar">
        <span class="muted small">${esc(t(L, 'statsPoints'))}</span>
        <div class="stepper">
          <button type="button" class="stepper-btn" data-action="stats-resolution" data-delta="-1" ${ui.statResolution === 0 ? 'disabled' : ''} aria-label="${esc(t(L, 'previous'))}">−</button>
          <span class="stepper-value">${esc(resolutionLabel)}</span>
          <button type="button" class="stepper-btn" data-action="stats-resolution" data-delta="1" ${ui.statResolution === 2 ? 'disabled' : ''} aria-label="${esc(t(L, 'next'))}">+</button>
        </div>
      </div>
      <div class="table-scroll stats-table-scroll">
        <table class="data-table stats-table">
          <thead>
            <tr>
              <th class="num">${esc(t(L, 'statsPointsHeader'))}</th>
              <th class="num">${esc(t(L, 'statsTotal'))}</th>
              <th class="num">${esc(playerName(L, 0))}</th>
              <th class="num">${esc(playerName(L, 1))}</th>
              <th class="num">${esc(playerName(L, 2))}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="5" class="empty-cell">${esc(t(L, 'statsEmpty'))}</td></tr>`}
          </tbody>
          <tfoot>
            <tr class="score-foot">
              <td>${esc(t(L, 'total'))}</td>
              <td class="num"><b>${grandTotal}</b></td>
              ${totals.map((v) => `<td class="num"><b>${v}</b></td>`).join('')}
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="muted small stats-hint">${esc(t(L, ui.statResolution === 2 ? 'statsHintFine' : ui.statResolution === 1 ? 'statsHint10' : 'statsHint30'))}</p>
    </div>`;
}

function statsCellData(color: number, type: number | null, player: number | null): { total: number; wins: number; losses: number } {
  const players = player === null ? [0, 1, 2] : [player];
  const types = type === null ? [0, 1, 2, 3] : [type];
  let wins = 0;
  let losses = 0;
  for (const p of players) for (const ty of types) {
    wins += state.gameStatistic[color][ty][p][0];
    losses += state.gameStatistic[color][ty][p][1];
  }
  return { total: wins + losses, wins, losses };
}

function renderStatsGames(): string {
  const L = lang();
  const playerFilter = ui.statPlayer === -1 ? null : ui.statPlayer;
  const filterName = playerFilter === null ? t(L, 'statsAll') : playerName(L, playerFilter);
  const colorNames: string[] = [
    t(L, 'null'),
    gameName(L, state.options, TRUMP.DIAMONDS),
    gameName(L, state.options, TRUMP.HEARTS),
    gameName(L, state.options, TRUMP.SPADES),
    gameName(L, state.options, TRUMP.CLUBS),
    t(L, 'grand'),
    t(L, 'ramsch'),
  ];
  const colTypes: Array<{ key: string; label: string; type: number | null }> = [
    { key: 'total', label: t(L, 'statsTotal'), type: null },
    { key: 'normal', label: t(L, 'statsNormal'), type: 0 },
    { key: 'hand', label: t(L, 'statsHand'), type: 1 },
    { key: 'ouvert', label: t(L, 'statsOuvert'), type: 2 },
    { key: 'ouvertHand', label: t(L, 'statsOuvertHand'), type: 3 },
  ];
  const colTotals = colTypes.map(() => ({ wins: 0, losses: 0 }));
  const rowsHtml = colorNames.map((name, color) => {
    const cells = colTypes.map((col, ci) => {
      const d = statsCellData(color, col.type, playerFilter);
      colTotals[ci].wins += d.wins;
      colTotals[ci].losses += d.losses;
      const tone = d.total === 0 ? '' : d.wins > d.losses ? 'tone-win' : d.losses > d.wins ? 'tone-loss' : 'tone-even';
      const text = d.total === 0 ? '–' : t(L, 'statsWonLost', { total: d.total, won: d.wins, lost: d.losses });
      return `<td class="num stats-cell ${tone}">${esc(text)}</td>`;
    }).join('');
    const iconHtml = color === 0
      ? contractIcon(TRUMP.NULL)
      : color === 6
        ? contractIcon(TRUMP.RAMSCH)
        : contractIcon(color - 1);
    return `<tr><td class="game-name-cell">${iconHtml}<span>${esc(name)}</span></td>${cells}</tr>`;
  }).join('');
  const footCells = colTotals.map((c) => {
    const total = c.wins + c.losses;
    return `<td class="num total-cell">${esc(total === 0 ? '–' : t(L, 'statsWonLost', { total, won: c.wins, lost: c.losses }))}</td>`;
  }).join('');
  return `
    <div class="stats-panel">
      <div class="stats-tabs" role="tablist">
        <button type="button" class="stats-tab" role="tab" aria-selected="false" data-action="stats-tab" data-value="points">${esc(t(L, 'statsPoints'))}</button>
        <button type="button" class="stats-tab is-selected" role="tab" aria-selected="true" data-action="stats-tab" data-value="games">${esc(t(L, 'statsNextGames'))}</button>
      </div>
      <div class="stats-toolbar">
        <div class="player-filter">
          <button type="button" class="stepper-btn" data-action="stats-player" data-delta="-1" aria-label="${esc(t(L, 'previous'))}">${icon('left')}</button>
          <span class="stepper-value">${esc(t(L, 'statsGames', { name: filterName }))}</span>
          <button type="button" class="stepper-btn" data-action="stats-player" data-delta="1" aria-label="${esc(t(L, 'next'))}">${icon('right')}</button>
        </div>
      </div>
      <div class="table-scroll stats-table-scroll">
        <table class="data-table stats-table stats-games-table">
          <thead>
            <tr>
              <th>${esc(t(L, 'game'))}</th>
              ${colTypes.map((c) => `<th class="num">${esc(c.label)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot><tr class="score-foot"><td>${esc(t(L, 'total'))}</td>${footCells}</tr></tfoot>
        </table>
      </div>
    </div>`;
}

function renderStatsOverlay(): string {
  const L = lang();
  const body = ui.statsTab === 'points' ? renderStatsPoints() : renderStatsGames();
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'statsTitle'), ui.statsTab === 'points' ? t(L, 'statsPoints') : t(L, 'statsGames', { name: ui.statPlayer === -1 ? t(L, 'statsAll') : playerName(L, ui.statPlayer) }))}
     ${body}
     <div class="modal-actions">
       <button type="button" class="btn btn-ghost-danger" data-action="stats-delete">${icon('delete')}<span>${esc(t(L, 'statsDelete'))}</span></button>
       <span class="flex-spacer"></span>
       <button type="button" class="btn" data-action="stats-next">${ui.statsTab === 'points' ? esc(t(L, 'statsNextGames')) : esc(t(L, 'statsBackPoints'))}</button>
       <button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'continue'))}</button>
     </div>`,
    { kind: 'wide stats-modal', label: t(L, 'statsTitle') },
  );
}

function protocolHasGame(): boolean {
  // A real game always has ten recorded tricks; pass-out entries have none.
  return state.prot1.stichgem > 0;
}

function sortedProtocolColumns(p: Protocol): number[][] {
  const cols: number[][] = [[], [], []];
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < 10; i++) cols[s].push(p.stiche[i][s]);
    if (ui.logSort) {
      for (let i = 0; i < 9; i++) {
        for (let j = i + 1; j < 10; j++) {
          if (lowerCard(cols[s][i], cols[s][j], p.trumpf === TRUMP.NULL ? 1 : 0, p.trumpf, [0, 1, 2, 3])) {
            const h = cols[s][i];
            cols[s][i] = cols[s][j];
            cols[s][j] = h;
          }
        }
      }
    }
  }
  return cols;
}

function renderProtocolOverlay(): string {
  const L = lang();
  if (!protocolHasGame()) {
    return modalShell(
      `${overlayHead(t(L, 'appName'), t(L, 'logTitle'), t(L, 'logSubtitle'))}
       <p class="empty-state">${esc(t(L, 'logNoGame'))}</p>
       <div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'logContinue'))}</button></div>`,
      { kind: 'wide log-modal', label: t(L, 'logTitle') },
    );
  }
  const p = state.prot1;
  const c: ContractView = {
    trumpf: p.trumpf,
    hand: p.handsp,
    schneider: p.ehsso === 2,
    schwarz: p.ehsso === 3,
    ouvert: p.ehsso === 4 || p.ehsso === 5,
    spitze: p.spitze,
    revolution: p.revolution,
  };
  const cols = sortedProtocolColumns(p);
  const showPoints = p.trumpf !== TRUMP.NULL;
  let running = [0, 0, 0];
  if (p.trumpf !== TRUMP.RAMSCH) running[p.spieler] = pointsOfCards(p.skat[1]);
  let rowsHtml = '';
  const trickCount = p.stichgem;
  for (let i = 0; i < 10; i++) {
    if (!ui.logSort && i >= trickCount && !(p.gewonn && trickCount !== 0)) {
      // Show remaining rows muted only when a game was conceded early; normal games have 10.
      if (trickCount === 10) break;
    }
    let pointsCell = '';
    if (showPoints && !ui.logSort) {
      if (i < trickCount) {
        const winnerP = p.gemacht[i];
        const trickPts = pointsOfCards([p.stiche[i][0], p.stiche[i][1], p.stiche[i][2]]);
        if (p.trumpf === TRUMP.RAMSCH || trickPts >= 0) running[winnerP] += trickPts;
        if (p.trumpf === TRUMP.RAMSCH && i === 9) {
          if (state.options.skatToLoser !== 0) {
            let loser = 0;
            if (running[1] > running[loser]) loser = 1;
            if (running[2] > running[loser]) loser = 2;
            running[loser] += pointsOfCards(p.skat[1]);
          } else {
            running[p.gemacht[9]] += pointsOfCards(p.skat[1]);
          }
        }
        if (p.trumpf === TRUMP.RAMSCH) {
          pointsCell = `<td class="num trick-pts">${esc(`${running[0]} / ${running[1]} / ${running[2]}`)}</td>`;
        } else {
          const decl = running[p.spieler];
          const def = running[0] + running[1] + running[2] - decl;
          const cls = decl > 60 || def >= 60 ? 'is-decided' : '';
          pointsCell = `<td class="num trick-pts ${cls}">${esc(`${decl} / ${def}`)}</td>`;
        }
      } else {
        pointsCell = `<td class="num trick-pts"></td>`;
      }
    }
    const cells = [0, 1, 2].map((seat) => {
      let card: number;
      let isWinner = false;
      let isLeader = false;
      if (ui.logSort) {
        card = cols[seat][i];
      } else {
        card = p.stiche[i][seat];
        isWinner = i < trickCount && p.gemacht[i] === seat;
        isLeader = i < trickCount && p.anspiel[i] === seat;
      }
      if (card === undefined || card === null || (card === 0 && p.stichgem === 0)) {
        return `<td class="trick-card-cell ${isWinner ? 'is-winner' : ''}"><span class="pcard-mini">–</span></td>`;
      }
      const label = rankLabel(state.options.faceStyle, card & 7);
      const tone = suitColorClass(state.options.deckStyle, card >> 3);
      const trumpish = p.trumpf !== TRUMP.NULL && ((card & 7) === RANK.JACK || (card >> 3) === p.trumpf);
      const isSpitze = p.spitze && card === topTrumpCard(p.trumpf);
      return `<td class="trick-card-cell ${tone} ${isWinner ? 'is-winner' : ''} ${isLeader ? 'is-leader' : ''} ${trumpish ? 'is-trump' : ''}">
        <span class="pcard-mini">${isSpitze ? `<span class="spitze-tag">${esc(t(L, 'spitze'))}</span>` : ''}${suitSvg(suitGlyphKind(state.options.deckStyle, card >> 3), 'pcard-suit')}<b>${esc(label)}</b></span>
      </td>`;
    }).join('');
    rowsHtml += `<tr><td class="trick-no">${i + 1}</td>${cells}${pointsCell}</tr>`;
  }
  const skatWas = p.skat[0];
  const putDown = p.skat[1];
  const cardChip = (card: number) => `<span class="pcard-chip ${suitColorClass(state.options.deckStyle, card >> 3)}">${suitSvg(suitGlyphKind(state.options.deckStyle, card >> 3), 'pcard-suit')}<b>${esc(rankLabel(state.options.faceStyle, card & 7))}</b></span>`;
  const valueText = p.gewonn ? p.spwert : -p.spwert;
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'logTitle'), t(L, 'logSubtitle'))}
     <div class="protocol-summary">
       <div class="protocol-contract">
         ${contractIcon(c.trumpf)}
         <div><b>${esc(contractLabel(L, state.options, c))}</b><span>${esc(playerName(L, p.spieler))} · ${esc(p.gewonn ? t(L, 'resultWon') : t(L, 'resultLost'))} · ${esc(t(L, 'resultGameValue', { v: signed(valueText) }))}</span></div>
       </div>
       <div class="protocol-chips">
         <span class="skat-line"><em>${esc(t(L, 'logSkatWas'))}:</em> ${cardChip(skatWas[0])}${cardChip(skatWas[1])}</span>
         ${p.handsp
           ? `<span class="skat-line"><em>${esc(t(L, 'logPutDown'))}:</em> ${esc(t(L, 'logHandPlayed'))}</span>`
           : p.trumpf === TRUMP.RAMSCH
             ? ''
             : `<span class="skat-line"><em>${esc(t(L, 'logPutDown'))}:</em> ${cardChip(putDown[0])}${cardChip(putDown[1])}</span>`}
       </div>
     </div>
     <div class="table-scroll">
       <table class="data-table protocol-table">
         <thead>
           <tr>
             <th>#</th>
             <th>${esc(playerName(L, 0))}</th>
             <th>${esc(playerName(L, 1))}</th>
             <th>${esc(playerName(L, 2))}</th>
             ${ui.logSort || !showPoints ? '' : `<th class="num">${esc(t(L, 'points'))}</th>`}
           </tr>
         </thead>
         <tbody>${rowsHtml}</tbody>
       </table>
     </div>
     <div class="modal-actions">
       <button type="button" class="btn" data-action="log-sort">${icon('sort')}<span>${esc(ui.logSort ? t(L, 'logSortPlay') : t(L, 'logSort'))}</span></button>
       <button type="button" class="btn" data-action="log-list">${icon('list')}<span>${esc(t(L, 'logList'))}</span></button>
       <span class="flex-spacer"></span>
       <button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'logContinue'))}</button>
     </div>`,
    { kind: 'wide log-modal', label: t(L, 'logTitle') },
  );
}

function renderReplayOverlay(): string {
  const L = lang();
  const choices: Array<{ id: 1 | 2 | 3; label: string; hint: string }> = [
    { id: 1, label: t(L, 'replayFromAndroido'), hint: '' },
    { id: 2, label: t(L, 'replayFromMe'), hint: playerName(L, 0) },
    { id: 3, label: t(L, 'replayFromAndroida'), hint: '' },
  ];
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'replayTitle'), t(L, 'replaySubtitle'))}
     <div class="replay-choices">
       ${choices.map((c) => `<button type="button" class="replay-choice ${ui.replayFrom === c.id ? 'is-selected' : ''}" data-action="replay-select" data-from="${c.id}" aria-pressed="${ui.replayFrom === c.id}">
         <span class="replay-avatar">${c.id === 2 ? suitSvg('spades') : '<span class="replay-glyph">A</span>'}</span>
         <span><b>${esc(c.label)}</b>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</span>
       </button>`).join('')}
     </div>
     <div class="modal-actions">
       <button type="button" class="btn" data-action="close-overlay">${esc(t(L, 'back'))}</button>
       <button type="button" class="btn btn-primary btn-lg" data-action="replay-start">${esc(t(L, 'replayStart'))}</button>
     </div>`,
    { kind: 'narrow replay-modal', label: t(L, 'replayTitle') },
  );
}

function renderLastTrickOverlay(): string {
  const L = lang();
  const tr = state.tricks[state.stich - 2];
  let inner = `<p class="empty-state">${esc(t(L, 'logNoGame'))}</p>`;
  if (tr) {
    inner = `<div class="last-trick-grid">
      ${[0, 1, 2].map((i) => {
        const player = (tr.leader + i) % 3;
        return `<div class="last-trick-cell">
          ${renderTableCard(tr.cards[i], { size: 'md', faceStyle: state.options.faceStyle, deckStyle: state.options.deckStyle, language: L, extraClass: player === tr.winner ? 'is-winner' : '' })}
          <span>${esc(playerName(L, player))}${player === tr.winner ? ' ✓' : ''}</span>
        </div>`;
      }).join('')}
    </div>
    <p class="muted small center-text">${esc(t(L, 'trickWonBy', { name: playerName(L, tr.winner), pts: tr.points }))}</p>`;
  }
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'menuLastTrick'), '')}
     ${inner}
     <div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'continue'))}</button></div>`,
    { kind: 'narrow', label: t(L, 'menuLastTrick') },
  );
}

function renderAboutOverlay(): string {
  const L = lang();
  return modalShell(
    `${overlayHead(t(L, 'appName'), t(L, 'aboutTitle'), t(L, 'aboutVersion'))}
     <div class="about-body">
       <section class="about-section inset">
         <div class="about-copyright">${esc(t(L, 'aboutCopyright'))}</div>
         <p>${esc(t(L, 'aboutLicense1'))}<br />${esc(t(L, 'aboutLicense2'))}</p>
         <p>${esc(t(L, 'aboutPort'))}</p>
         <div class="about-links">
           <a href="https://github.com/rnauber/xskat-android" target="_blank" rel="noopener noreferrer">${esc(t(L, 'aboutSource'))} ↗</a>
           <a href="https://github.com/dm3jan/xskat" target="_blank" rel="noopener noreferrer">${esc(t(L, 'aboutX11Source'))} ↗</a>
           <a href="https://commons.wikimedia.org/wiki/Category:German_Skat_cards_(SVG_set_by_Mfrasca)" target="_blank" rel="noopener noreferrer">${esc(t(L, 'aboutDeckSource'))} ↗</a>
         </div>
       </section>
       <section class="about-section inset">
         <h3>${esc(t(L, 'aboutDeckTitle'))}</h3>
         <p>${esc(t(L, 'aboutDeck'))}</p>
       </section>
       <section class="about-section inset">
         <h3>${esc(t(L, 'aboutRulesTitle'))}</h3>
         <p>${esc(t(L, 'aboutRules'))}</p>
         <p class="muted small">${esc(t(L, 'aboutShortcuts'))}</p>
       </section>
     </div>
     <div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-overlay">${esc(t(L, 'close'))}</button></div>`,
    { kind: 'wide about-modal', label: t(L, 'aboutTitle') },
  );
}

function renderOverlay(): string {
  if (ui.overlay === 'menu') return renderMenuOverlay();
  if (ui.overlay === 'options') return renderOptionsOverlay();
  if (ui.overlay === 'list') return renderListOverlay();
  if (ui.overlay === 'stats') return renderStatsOverlay();
  if (ui.overlay === 'log') return renderProtocolOverlay();
  if (ui.overlay === 'replay') return renderReplayOverlay();
  if (ui.overlay === 'lasttrick') return renderLastTrickOverlay();
  if (ui.overlay === 'about') return renderAboutOverlay();
  return '';
}

function renderModalRoot(): string {
  if (ui.welcome) return renderWelcome();
  if (ui.confirm) return renderConfirm();
  if (ui.overlay) return renderOverlay();
  return renderEngineModal();
}

function renderToast(): string {
  if (!ui.toast) return '';
  return `<div class="toast toast-${ui.toast.kind}" role="status"><span>${esc(ui.toast.text)}</span></div>`;
}

function renderPwaStrip(): string {
  const L = lang();
  if (ui.updateReady) {
    return `<div class="pwa-strip pwa-strip-update"><span>${esc(t(L, 'updateAvailable'))}</span><button type="button" class="btn btn-primary btn-sm" data-action="update-reload">${esc(t(L, 'updateButton'))}</button></div>`;
  }
  if (ui.installAvailable && !ui.standalone && !ui.installDismissed) {
    return `<div class="pwa-strip"><span>${esc(t(L, 'installPrompt'))}</span><button type="button" class="btn btn-primary btn-sm" data-action="install-app">${esc(t(L, 'installButton'))}</button><button type="button" class="pwa-strip-dismiss" data-action="dismiss-install" aria-label="${esc(t(L, 'close'))}">${icon('close')}</button></div>`;
  }
  return '';
}

function render(): void {
  const app = document.getElementById('app');
  if (!app) return;

  // Settings dialogs re-render the whole app; keep the open dialog's scroll
  // position and the focused control so selecting an option never makes the
  // dialog jump or wiggle.
  const oldPanel = app.querySelector<HTMLElement>('.modal-panel');
  const oldLayer = app.querySelector<HTMLElement>('.modal-layer');
  const oldPanelClass = oldPanel?.className ?? '';
  const panelScrollTop = oldPanel?.scrollTop ?? 0;
  const panelScrollLeft = oldPanel?.scrollLeft ?? 0;
  const layerScrollTop = oldLayer?.scrollTop ?? 0;
  const active = document.activeElement instanceof HTMLElement && app.contains(document.activeElement)
    ? document.activeElement
    : null;
  const focusScope = active?.closest('.modal-panel') ? 'modal' : active?.closest('.topbar') ? 'topbar' : active ? 'app' : null;
  const focusKey = active
    ? {
        action: active.dataset.action ?? '',
        field: active.dataset.field ?? '',
        value: active.dataset.value ?? '',
        language: active.dataset.language ?? '',
        delta: active.dataset.delta ?? '',
        card: active.dataset.card ?? '',
      }
    : null;

  syncDocumentLanguage();
  const strip = renderPwaStrip();
  const html = `
    <div class="app-shell ${ui.standalone ? 'is-standalone' : ''} ${strip ? 'has-strip' : ''}">
      ${renderTopbar()}
      ${strip}
      <main class="table-wrap">${renderTable()}</main>
      <div id="modal-root">${renderModalRoot()}</div>
      <div id="toast-root" aria-live="polite">${renderToast()}</div>
    </div>
  `;
  app.innerHTML = html;

  const newPanel = app.querySelector<HTMLElement>('.modal-panel');
  const newLayer = app.querySelector<HTMLElement>('.modal-layer');
  if (newPanel && newPanel.className === oldPanelClass) {
    newPanel.scrollTop = panelScrollTop;
    newPanel.scrollLeft = panelScrollLeft;
    if (newLayer) newLayer.scrollTop = layerScrollTop;
  }

  if (focusScope && focusKey?.action) {
    const scope = focusScope === 'modal'
      ? newPanel
      : focusScope === 'topbar'
        ? app.querySelector<HTMLElement>('.topbar')
        : app;
    if (scope) {
      for (const el of scope.querySelectorAll<HTMLElement>('[data-action]')) {
        if ((el.dataset.action ?? '') !== focusKey.action) continue;
        if ((el.dataset.field ?? '') !== focusKey.field) continue;
        if ((el.dataset.value ?? '') !== focusKey.value) continue;
        if ((el.dataset.language ?? '') !== focusKey.language) continue;
        if ((el.dataset.delta ?? '') !== focusKey.delta) continue;
        if ((el.dataset.card ?? '') !== focusKey.card) continue;
        el.focus({ preventScroll: true });
        break;
      }
    }
  }
  ui.dealFlash = false;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

function applyOptionField(field: string, rawValue: string): void {
  const boolVal = rawValue === '1' || rawValue === 'true';
  if (field === 'language') {
    setLanguage(rawValue === 'de' ? 'de' : 'en');
    return;
  }
  if (field === 'deckStyle') {
    const deck = rawValue as Options['deckStyle'];
    const language = state.options.language;
    if (deck === 'german') applyOptions(state, { deckStyle: deck, faceStyle: 'UOK', alternateSort: 0 });
    else if (deck === 'french') applyOptions(state, { deckStyle: deck, faceStyle: language === 'en' ? 'JQK' : 'BDK', alternateSort: 1 });
    else applyOptions(state, { deckStyle: deck, faceStyle: language === 'en' ? 'JQK' : 'BDK', alternateSort: 0 });
    return;
  }
  if (field === 'strength') applyOptions(state, { strength: clamp(Number(rawValue), -4, 0) });
  else if (field === 'animSpeed') applyOptions(state, { animSpeed: Number(rawValue) });
  else if (field === 'faceStyle') applyOptions(state, { faceStyle: rawValue as Options['faceStyle'] });
  else if (field === 'alternateSort') applyOptions(state, { alternateSort: Number(rawValue) ? 1 : 0 });
  else if (field === 'ramschMode') applyOptions(state, { ramschMode: clamp(Number(rawValue), 0, 2) as 0 | 1 | 2 });
  else if (field === 'kontraMode') applyOptions(state, { kontraMode: clamp(Number(rawValue), 0, 2) as 0 | 1 | 2 });
  else if (field === 'schieberamsch') applyOptions(state, { schieberamsch: boolVal });
  else if (field === 'skatToLoser') applyOptions(state, { skatToLoser: Number(rawValue) ? 1 : 0 });
  else if (field === 'hints') applyOptions(state, { hints: boolVal });
  else if (field === 'takeTrickAfter') applyOptions(state, { takeTrickAfter: clamp(Number(rawValue), 0, 101) });
}

function handleConfirmYes(): void {
  const kind = ui.confirm;
  ui.confirm = null;
  if (kind === 'new-game') {
    ui.overlay = null;
    ui.dealFlash = true;
    ui.prevTrickCards = [];
    newGame(state);
    afterEngineChange();
    return;
  }
  if (kind === 'delete-list') {
    clearList(state);
    ui.overlay = 'list';
    afterEngineChange();
    return;
  }
  if (kind === 'delete-stats') {
    clearStatistics(state);
    ui.overlay = 'stats';
    afterEngineChange();
  }
}

function stepTakeTrick(delta: number): void {
  const cur = state.options.takeTrickAfter;
  let next: number;
  if (delta < 0) {
    if (cur >= 101) next = 100;
    else if (cur > 10) next = cur - 10;
    else next = 0;
  } else {
    next = cur + 10;
    if (next >= 101) next = 101;
  }
  applyOptions(state, { takeTrickAfter: next });
}

function answerAnnounceError(err: string): string {
  const L = lang();
  if (err === 'hand-only') return t(L, 'announceHandOnly');
  if (err === 'overbid') return t(L, 'announceOverbid');
  if (err === 'spitze-invalid') return t(L, 'announceSpitzeInvalid');
  return t(L, 'announceBidTooHighForNull');
}

function handleAction(action: string, el: HTMLElement): void {
  const L = lang();
  switch (action) {
    case 'table-collect':
      if (state.phase === 'trick') {
        if (collectTrick(state)) afterEngineChange();
      }
      return;
    case 'open-list':
      openOverlay('list');
      return;
    case 'open-stats':
      ui.statsTab = 'points';
      openOverlay('stats');
      return;
    case 'open-menu':
      openOverlay('menu');
      return;
    case 'set-language':
      setLanguage(el.dataset.language === 'de' ? 'de' : 'en');
      saveState();
      render();
      return;
    case 'open-log':
      ui.logSort = false;
      openOverlay('log');
      return;
    case 'open-about':
      openOverlay('about');
      return;
    case 'close-overlay':
      closeOverlay();
      return;
    case 'welcome-start':
      safeSet(WELCOME_KEY, '1');
      ui.welcome = false;
      render();
      schedule();
      return;
    case 'welcome-about':
      safeSet(WELCOME_KEY, '1');
      ui.welcome = false;
      ui.overlay = 'about';
      render();
      return;
    case 'bid-say':
      if (humanBidSay(state)) afterEngineChange();
      return;
    case 'bid-accept':
      if (humanBidAccept(state)) afterEngineChange();
      return;
    case 'bid-pass':
      if (humanBidPass(state)) afterEngineChange();
      return;
    case 'hand-yes':
      if (chooseHand(state, true)) afterEngineChange();
      return;
    case 'hand-no':
      if (chooseHand(state, false)) afterEngineChange();
      return;
    case 'discard-card': {
      const card = Number(el.dataset.card);
      const pickedUp = swapDiscardCard(state, card);
      if (pickedUp !== null) {
        ui.discardError = null;
        ui.discardPickedCard = pickedUp;
        afterEngineChange();
      }
      return;
    }
    case 'discard-done': {
      const err = confirmDiscard(state);
      if (err === 'jack') {
        ui.discardError = t(L, 'jackNotAllowed');
        render();
        return;
      }
      if (err) {
        ui.discardError = t(L, 'badDiscard');
        render();
        return;
      }
      ui.discardError = null;
      afterEngineChange();
      return;
    }
    case 'announce-set': {
      const field = el.dataset.field ?? '';
      const raw = el.dataset.value;
      ui.announceError = null;
      if (field === 'trumpf' && raw !== undefined) {
        ui.announce.trumpf = Number(raw) as AnnounceDraft['trumpf'];
        if (ui.announce.trumpf === TRUMP.NULL) {
          ui.announce.schneider = false;
          ui.announce.schwarz = false;
        }
        if (ui.announce.trumpf !== TRUMP.NULL && !state.handsp) {
          ui.announce.schneider = false;
          ui.announce.schwarz = false;
          ui.announce.ouvert = false;
        }
      } else if (field === 'schneider') ui.announce.schneider = !ui.announce.schneider;
      else if (field === 'schwarz') ui.announce.schwarz = !ui.announce.schwarz;
      else if (field === 'ouvert') ui.announce.ouvert = !ui.announce.ouvert;
      else if (field === 'spitze') ui.announce.spitze = !ui.announce.spitze;
      render();
      return;
    }
    case 'announce-submit': {
      const choice: AnnounceChoice = {
        trumpf: ui.announce.trumpf,
        schneider: ui.announce.schneider,
        schwarz: ui.announce.schwarz,
        ouvert: ui.announce.ouvert,
        revolution: ui.announce.revolution,
        spitze: ui.announce.spitze,
      };
      const err = announceContract(state, choice);
      if (err) {
        ui.announceError = answerAnnounceError(err);
        render();
        return;
      }
      ui.announceError = null;
      afterEngineChange();
      return;
    }
    case 'announce-back':
      if (returnToDiscard(state)) afterEngineChange();
      return;
    case 'declaration-continue':
      if (continueDeclaration(state)) afterEngineChange();
      return;
    case 'kontra-yes':
      if (answerKontra(state, true)) afterEngineChange();
      return;
    case 'kontra-no':
      if (answerKontra(state, false)) afterEngineChange();
      return;
    case 'konre-continue':
      if (answerKontra(state, false)) afterEngineChange();
      return;
    case 'ramsch-accept':
      if (humanRamschOffer(state, true)) afterEngineChange();
      return;
    case 'ramsch-pass':
      if (humanRamschOffer(state, false)) afterEngineChange();
      return;
    case 'play-card': {
      const card = Number(el.dataset.card);
      if (playHumanCard(state, card)) afterEngineChange();
      return;
    }
    case 'collect-trick':
      if (collectTrick(state)) afterEngineChange();
      return;
    case 'passout-continue':
      if (continuePassout(state)) afterEngineChange();
      return;
    case 'result-continue':
      if (continueAfterResult(state)) {
        ui.overlay = null;
        ui.dealFlash = true;
        afterEngineChange();
      }
      return;
    case 'result-replay':
      ui.replayFrom = 2;
      openOverlay('replay');
      return;
    case 'result-log':
      ui.logSort = false;
      openOverlay('log');
      return;
    case 'menu-new-game':
      ui.confirm = 'new-game';
      render();
      return;
    case 'menu-options':
      ui.overlay = 'options';
      render();
      return;
    case 'menu-last-trick':
      if (state.phase === 'playing' && state.stich > 1) {
        ui.overlay = 'lasttrick';
        render();
      }
      return;
    case 'menu-sort':
      if (toggleSortForNull(state)) {
        ui.overlay = null;
        afterEngineChange();
      }
      return;
    case 'menu-install':
      void promptInstall();
      return;
    case 'install-app':
      void promptInstall();
      return;
    case 'dismiss-install':
      ui.installDismissed = true;
      render();
      return;
    case 'update-reload':
      reloadForUpdate();
      return;
    case 'options-done':
      closeOverlay();
      return;
    case 'options-list':
      ui.overlay = 'list';
      render();
      return;
    case 'options-new-game':
      ui.overlay = 'options';
      ui.confirm = 'new-game';
      render();
      return;
    case 'confirm-yes':
      handleConfirmYes();
      return;
    case 'confirm-no':
      closeConfirm();
      schedule();
      return;
    case 'option-set': {
      const field = el.dataset.field ?? '';
      const value = el.dataset.value ?? '';
      applyOptionField(field, value);
      saveState();
      render();
      return;
    }
    case 'take-trick-step':
      stepTakeTrick(Number(el.dataset.delta));
      saveState();
      render();
      return;
    case 'stats-tab':
      ui.statsTab = el.dataset.value === 'games' ? 'games' : 'points';
      render();
      return;
    case 'stats-resolution': {
      const delta = Number(el.dataset.delta);
      ui.statResolution = clamp(ui.statResolution + delta, 0, 2) as 0 | 1 | 2;
      render();
      return;
    }
    case 'stats-player': {
      const order: Array<-1 | 0 | 1 | 2> = [-1, 0, 1, 2];
      const idx = order.indexOf(ui.statPlayer);
      const delta = Number(el.dataset.delta);
      ui.statPlayer = order[(idx + delta + order.length) % order.length];
      render();
      return;
    }
    case 'stats-next':
      ui.statsTab = ui.statsTab === 'points' ? 'games' : 'points';
      render();
      return;
    case 'stats-delete':
      ui.confirm = 'delete-stats';
      render();
      return;
    case 'list-delete':
      ui.confirm = 'delete-list';
      render();
      return;
    case 'log-sort':
      ui.logSort = !ui.logSort;
      render();
      return;
    case 'log-list':
      ui.overlay = 'list';
      render();
      return;
    case 'replay-select':
      ui.replayFrom = Number(el.dataset.from) as 1 | 2 | 3;
      render();
      return;
    case 'replay-start': {
      const from = ui.replayFrom;
      ui.overlay = null;
      if (replayAfterResult(state, from)) {
        ui.dealFlash = true;
        afterEngineChange();
      }
      return;
    }
    default:
      return;
  }
}

function onClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target) return;
  const el = target.closest<HTMLElement>('[data-action]');
  if (!el) return;
  const action = el.dataset.action ?? '';
  if (action === 'backdrop-close') {
    // A click inside .modal-panel bubbles here with target != layer.
    if (event.target === el) {
      if (ui.overlay && !ui.confirm) closeOverlay();
    }
    return;
  }
  handleAction(action, el);
}

function onKeyDown(event: KeyboardEvent): void {
  const key = event.key;
  if (key === 'Escape') {
    if (ui.confirm) {
      closeConfirm();
      schedule();
    } else if (ui.overlay) {
      closeOverlay();
    }
    return;
  }
  if (ui.welcome || ui.confirm || ui.overlay) return;
  const tag = (event.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (key === ' ' || key === 'Spacebar') {
    if (state.phase === 'trick') {
      event.preventDefault();
      if (collectTrick(state)) afterEngineChange();
    }
    return;
  }
  if (state.phase === 'playing' && currentActor(state) === 0) {
    let index = -1;
    if (key >= '1' && key <= '9') index = Number(key) - 1;
    else if (key === '0') index = 9;
    if (index >= 0) {
      const hand = visibleHandCards();
      const card = hand[index];
      if (card !== undefined) {
        event.preventDefault();
        if (playHumanCard(state, card)) afterEngineChange();
      }
    }
    return;
  }
  if (state.phase === 'discard' && state.prompt?.kind === 'discard') {
    let index = -1;
    if (key >= '1' && key <= '9') index = Number(key) - 1;
    else if (key === '0') index = 9;
    if (index >= 0) {
      const hand = visibleHandCards();
      const card = hand[index];
      if (card !== undefined) {
        const pickedUp = swapDiscardCard(state, card);
        if (pickedUp !== null) {
          ui.discardError = null;
          ui.discardPickedCard = pickedUp;
          afterEngineChange();
        }
      }
    }
  }
}

function bindEvents(): void {
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });
  window.addEventListener('online', () => {
    ui.offline = false;
    toast(t(lang(), 'onlineAgain'), 'success', 2200);
    render();
  });
  window.addEventListener('offline', () => {
    ui.offline = true;
    toast(t(lang(), 'offlineReady'), 'info', 3200);
    render();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    ui.installAvailable = true;
    render();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    ui.installAvailable = false;
    ui.toast = { text: t(lang(), 'menuInstalled'), kind: 'success', until: Date.now() + 2800 };
    render();
  });
}

async function promptInstall(): Promise<void> {
  const prompt = deferredInstallPrompt;
  if (!prompt) {
    ui.toast = { text: t(lang(), 'installPrompt'), kind: 'info', until: Date.now() + 3200 };
    render();
    return;
  }
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      deferredInstallPrompt = null;
      ui.installAvailable = false;
    }
  } catch {
    // Browser declined to show the prompt; menu remains available.
  }
  render();
}

function reloadForUpdate(): void {
  reloadingForUpdate = true;
  const waiting = swRegistration?.waiting;
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(() => {
    window.location.reload();
  }, waiting ? 350 : 0);
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  // Service workers need a secure context: HTTPS, localhost, or any 127.0.0.0/8 loopback address.
  if (!window.isSecureContext) return;
  const doRegister = () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        swRegistration = reg;
        if (reg.waiting) {
          ui.updateReady = true;
          render();
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              ui.updateReady = true;
              render();
            }
          });
        });
      })
      .catch((err) => {
        console.warn('XSkat PWA: service worker registration failed', err);
      });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForUpdate) window.location.reload();
    });
  };
  if (document.readyState === 'complete') doRegister();
  else window.addEventListener('load', doRegister, { once: true });
}

function handleUrlParams(): void {
  const params = new URLSearchParams(window.location.search);
  const requestedLanguage = params.get('lang');
  if (requestedLanguage === 'de' || requestedLanguage === 'en') {
    setLanguage(requestedLanguage);
    saveState();
  }
  if (params.get('open') === 'stats') {
    ui.overlay = 'stats';
    ui.statsTab = 'points';
  } else if (params.get('open') === 'list') {
    ui.overlay = 'list';
  }
  if (params.get('source') === 'pwa') {
    // Launched from the manifest shortcut: just start at the table.
    history.replaceState(null, '', window.location.pathname);
  }
}

export function boot(): void {
  initState();
  bindEvents();
  registerServiceWorker();
  handleUrlParams();
  syncUiWithState();
  render();
  schedule();
}
