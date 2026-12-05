/**
 * Awards presentation mode — look/timing from reference/PRYSM_Awards_v2.html.
 * Uses a frozen snapshot; never writes ranking storage itself.
 * Phase 1: data-driven deck (opening / worst / best / ending).
 */
import {
  freezeAwardsSnapshot,
  lampCountForScore,
  buildSampleEntries
} from './ranking.js';
import {
  MAX_BEST_COUNT,
  MAX_WORST_COUNT,
  bestRevealOrder,
  clampBestCount,
  clampWorstCount,
  enabledPlayableSlides,
  loadPresentationConfig,
  normalizeOrder,
  worstRevealOrder
} from './presentation-config.js';
import { validatePresentationStart } from './presentation-validate.js';
import {
  buildDistributionPayload,
  buildFinalPayload,
  buildOverviewPayload,
  buildWinnersPayload,
  visibleFieldCount
} from './presentation-stats.js';
import { buildVenueSafeState, createVenuePublisher } from './venue-channel.js';
import { getImageObjectUrl } from './media-store.js';
import { clearPresentationProgress, savePresentationProgress } from './presentation-storage.js';
import { createOpeningEndingVisual } from './opening-ending-visual.js';

const BADGE_SRC = {
  1: 'assets/awards/badge-1.png',
  2: 'assets/awards/badge-2.png',
  3: 'assets/awards/badge-3.png',
  4: 'assets/awards/badge-4.png',
  5: 'assets/awards/badge-5.png'
};

const LAMP_SVG = `<svg class="awards-lamps" viewBox="0 0 1672 941" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
  <linearGradient id="led-unlit" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#3a404c"/>
    <stop offset="45%" stop-color="#1c212b"/>
    <stop offset="100%" stop-color="#0b0e14"/>
  </linearGradient>
  <linearGradient id="led-gloss" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/>
    <stop offset="35%" stop-color="#ffffff" stop-opacity="0.08"/>
    <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
</defs>
<g class="lamp-wrap" data-lamp="1"><rect class="lamp" data-lamp="1" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="813.8073" y="627.1460" transform="rotate(-127.500000 840.8073 637.1460)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="819.7473" y="628.7460" transform="rotate(-127.500000 840.8073 637.1460)"></rect></g>
<g class="lamp-wrap" data-lamp="2"><rect class="lamp" data-lamp="2" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="774.3884" y="558.8704" transform="rotate(-112.500000 801.3884 568.8704)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="780.3284" y="560.4704" transform="rotate(-112.500000 801.3884 568.8704)"></rect></g>
<g class="lamp-wrap" data-lamp="3"><rect class="lamp" data-lamp="3" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="753.9837" y="482.7189" transform="rotate(-97.500000 780.9837 492.7189)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="759.9237" y="484.3189" transform="rotate(-97.500000 780.9837 492.7189)"></rect></g>
<g class="lamp-wrap" data-lamp="4"><rect class="lamp" data-lamp="4" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="753.9837" y="403.8811" transform="rotate(-82.500000 780.9837 413.8811)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="759.9237" y="405.4811" transform="rotate(-82.500000 780.9837 413.8811)"></rect></g>
<g class="lamp-wrap" data-lamp="5"><rect class="lamp" data-lamp="5" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="774.3884" y="327.7296" transform="rotate(-67.500000 801.3884 337.7296)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="780.3284" y="329.3296" transform="rotate(-67.500000 801.3884 337.7296)"></rect></g>
<g class="lamp-wrap" data-lamp="6"><rect class="lamp" data-lamp="6" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="813.8073" y="259.4540" transform="rotate(-52.500000 840.8073 269.4540)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="819.7473" y="261.0540" transform="rotate(-52.500000 840.8073 269.4540)"></rect></g>
<g class="lamp-wrap" data-lamp="7"><rect class="lamp" data-lamp="7" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="869.5540" y="203.7073" transform="rotate(-37.500000 896.5540 213.7073)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="875.4940" y="205.3073" transform="rotate(-37.500000 896.5540 213.7073)"></rect></g>
<g class="lamp-wrap" data-lamp="8"><rect class="lamp" data-lamp="8" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="937.8296" y="164.2884" transform="rotate(-22.500000 964.8296 174.2884)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="943.7696" y="165.8884" transform="rotate(-22.500000 964.8296 174.2884)"></rect></g>
<g class="lamp-wrap" data-lamp="9"><rect class="lamp" data-lamp="9" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="1013.9811" y="143.8837" transform="rotate(-7.500000 1040.9811 153.8837)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1019.9211" y="145.4837" transform="rotate(-7.500000 1040.9811 153.8837)"></rect></g>
<g class="lamp-wrap" data-lamp="10"><rect class="lamp" data-lamp="10" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1092.8189" y="143.8837" transform="rotate(7.500000 1119.8189 153.8837)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1098.7589" y="145.4837" transform="rotate(7.500000 1119.8189 153.8837)"></rect></g>
<g class="lamp-wrap" data-lamp="11"><rect class="lamp" data-lamp="11" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1168.9704" y="164.2884" transform="rotate(22.500000 1195.9704 174.2884)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1174.9104" y="165.8884" transform="rotate(22.500000 1195.9704 174.2884)"></rect></g>
<g class="lamp-wrap" data-lamp="12"><rect class="lamp" data-lamp="12" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1237.2460" y="203.7073" transform="rotate(37.500000 1264.2460 213.7073)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1243.1860" y="205.3073" transform="rotate(37.500000 1264.2460 213.7073)"></rect></g>
<g class="lamp-wrap" data-lamp="13"><rect class="lamp" data-lamp="13" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1292.9927" y="259.4540" transform="rotate(52.500000 1319.9927 269.4540)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1298.9327" y="261.0540" transform="rotate(52.500000 1319.9927 269.4540)"></rect></g>
<g class="lamp-wrap" data-lamp="14"><rect class="lamp" data-lamp="14" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1332.4116" y="327.7296" transform="rotate(67.500000 1359.4116 337.7296)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1338.3516" y="329.3296" transform="rotate(67.500000 1359.4116 337.7296)"></rect></g>
<g class="lamp-wrap" data-lamp="15"><rect class="lamp" data-lamp="15" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1352.8163" y="403.8811" transform="rotate(82.500000 1379.8163 413.8811)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1358.7563" y="405.4811" transform="rotate(82.500000 1379.8163 413.8811)"></rect></g>
<g class="lamp-wrap" data-lamp="16"><rect class="lamp" data-lamp="16" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1352.8163" y="482.7189" transform="rotate(97.500000 1379.8163 492.7189)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1358.7563" y="484.3189" transform="rotate(97.500000 1379.8163 492.7189)"></rect></g>
<g class="lamp-wrap" data-lamp="17"><rect class="lamp" data-lamp="17" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1332.4116" y="558.8704" transform="rotate(112.500000 1359.4116 568.8704)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1338.3516" y="560.4704" transform="rotate(112.500000 1359.4116 568.8704)"></rect></g>
<g class="lamp-wrap" data-lamp="18"><rect class="lamp" data-lamp="18" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1292.9927" y="627.1460" transform="rotate(127.500000 1319.9927 637.1460)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1298.9327" y="628.7460" transform="rotate(127.500000 1319.9927 637.1460)"></rect></g>
</svg>`;

function fitNameFont(el, raw) {
  const text = String(raw || '');
  el.textContent = text;
  // Long Japanese names: shrink within the name plate without overflowing.
  const len = text.replace(/\s/g, '').length;
  if (len <= 6) el.style.fontSize = '3.5cqw';
  else if (len <= 10) el.style.fontSize = '2.8cqw';
  else if (len <= 14) el.style.fontSize = '2.3cqw';
  else el.style.fontSize = '1.9cqw';
}

/**
 * Build playable sequence from frozen snapshot + presentation deck.
 * @param {object} snapshot
 * @param {{
 *   includeLowestFirst?: boolean,
 *   deck?: object[],
 *   worstCount?: number,
 *   worstOrder?: 'countdown'|'countup',
 *   bestCount?: number,
 *   bestOrder?: 'countdown'|'countup'
 * }} opts
 */
export function buildAwardsSequence(snapshot, opts = {}) {
  const {
    includeLowestFirst = false,
    deck = null,
    worstCount = MAX_WORST_COUNT,
    worstOrder = 'countdown',
    bestCount = MAX_BEST_COUNT,
    bestOrder = 'countdown'
  } = opts;

  // Legacy path (tests / checkbox without deck): anon then top ceremony countdown
  if (!deck) {
    const seq = [];
    if (includeLowestFirst) {
      const count = clampWorstCount(worstCount);
      const byLabel = snapshot.worstByLabel || worstRanksFromLowest3(snapshot.lowest3Scores);
      seq.push({
        kind: 'anon',
        count,
        revealOrder: worstRevealOrder(count, worstOrder),
        scoresByWorst: pickWorstLabels(byLabel, count),
        scores: snapshot.lowest3Scores.slice()
      });
    }
    const order = bestRevealOrder(bestCount, bestOrder);
    const byRank = new Map((snapshot.topCeremony || []).map((p) => [p.rank, p]));
    for (const rank of order) {
      const p = byRank.get(rank);
      if (!p) continue;
      seq.push({
        kind: 'top',
        id: p.id,
        name: p.name,
        score: p.score,
        rank: p.rank,
        platinum: !!p.platinum
      });
    }
    return seq;
  }

  const entries = (snapshot.ranked || []).map((x) => ({
    id: x.id,
    name: x.name,
    score: x.score
  }));
  const bestSlide = deck.find((s) => s.type === 'best');
  const bestCountForWinners = clampBestCount(bestSlide?.settings?.count ?? bestCount);

  const seq = [];
  for (const slide of deck) {
    if (slide.type === 'opening') {
      seq.push({ kind: 'opening', settings: { ...(slide.settings || {}) } });
      continue;
    }
    if (slide.type === 'ending') {
      seq.push({ kind: 'ending', settings: { ...(slide.settings || {}) } });
      continue;
    }
    if (slide.type === 'customImage') {
      seq.push({
        kind: 'customImage',
        settings: { ...(slide.settings || {}) },
        imageId: slide.settings?.imageId || ''
      });
      continue;
    }
    if (slide.type === 'customText') {
      seq.push({
        kind: 'customText',
        settings: { ...(slide.settings || {}) }
      });
      continue;
    }
    if (slide.type === 'overview') {
      const payload = buildOverviewPayload(entries, slide.settings);
      seq.push({
        kind: 'overview',
        settings: { ...(slide.settings || {}) },
        fields: payload.fields,
        values: payload.values,
        revealMode: payload.revealMode,
        visibleCount: payload.revealMode === 'all' ? payload.fields.length : 0
      });
      continue;
    }
    if (slide.type === 'finalResults') {
      const payload = buildFinalPayload(entries, slide.settings);
      seq.push({
        kind: 'final',
        settings: { ...(slide.settings || {}) },
        fields: payload.fields,
        values: payload.values,
        revealMode: payload.revealMode,
        visibleCount: payload.revealMode === 'all' ? payload.fields.length : 0,
        visibleKeys: payload.revealMode === 'all' ? payload.fields.map((f) => f.key) : []
      });
      continue;
    }
    if (slide.type === 'distribution') {
      const payload = buildDistributionPayload(entries, slide.settings);
      seq.push({
        kind: 'distribution',
        ...payload,
        settings: { ...(slide.settings || {}) },
        visibleBands: payload.revealMode === 'all' ? payload.bands.length : 0,
        platinumRevealed: payload.revealMode === 'all' && payload.showPlatinum
      });
      continue;
    }
    if (slide.type === 'winners') {
      const payload = buildWinnersPayload(snapshot, bestCountForWinners, slide.settings);
      seq.push({
        kind: 'winners',
        ...payload,
        settings: { ...(slide.settings || {}) },
        revealed: payload.revealMode === 'all'
      });
      continue;
    }
    if (slide.type === 'worst') {
      const count = clampWorstCount(slide.settings?.count ?? worstCount);
      const order = normalizeOrder(slide.settings?.order ?? worstOrder);
      const byLabel = snapshot.worstByLabel || worstRanksFromLowest3(snapshot.lowest3Scores);
      seq.push({
        kind: 'anon',
        count,
        revealOrder: worstRevealOrder(count, order),
        scoresByWorst: pickWorstLabels(byLabel, count),
        scores: snapshot.lowest3Scores.slice()
      });
      continue;
    }
    if (slide.type === 'best') {
      const count = clampBestCount(slide.settings?.count ?? bestCount);
      const order = normalizeOrder(slide.settings?.order ?? bestOrder);
      const ranks = bestRevealOrder(count, order);
      const byRank = new Map((snapshot.topCeremony || []).map((p) => [p.rank, p]));
      for (const rank of ranks) {
        const p = byRank.get(rank);
        if (!p) continue;
        seq.push({
          kind: 'top',
          id: p.id,
          name: p.name,
          score: p.score,
          rank: p.rank,
          platinum: !!p.platinum
        });
      }
    }
  }
  return seq;
}

function pickWorstLabels(byLabel, count) {
  /** @type {Record<number, number|undefined>} */
  const out = {};
  for (let i = 1; i <= count; i += 1) out[i] = byLabel[i];
  return out;
}

/**
 * WORST ceremony steps (count-dependent).
 * 0 PRE; 1..count SOLO (order from revealOrder); count+1 LINEUP
 */
export function worstLineupStep(count = MAX_WORST_COUNT) {
  return clampWorstCount(count) + 1;
}

/** Editable constants for default count=3 (tests + docs). */
export const WORST_STEP = {
  PRE: 0,
  SOLO_1: 1,
  SOLO_2: 2,
  SOLO_3: 3,
  LINEUP: 4
};

/** Snapshot lowest3Scores are [3rd-lowest, 2nd-lowest, lowest]. Map to WORST 1..3. */
export function worstRanksFromLowest3(lowest3Scores) {
  const s = Array.isArray(lowest3Scores) ? lowest3Scores.slice() : [];
  return {
    1: s.length ? s[s.length - 1] : undefined, // lowest = WORST 1
    2: s.length >= 2 ? s[s.length - 2] : undefined,
    3: s.length >= 3 ? s[0] : undefined // 3rd-lowest among lows
  };
}

/** Visible score tiles for a WORST step (solo = 1, lineup = count). */
export function anonVisibleScoreCount(step, count = MAX_WORST_COUNT) {
  const n = clampWorstCount(count);
  if (step <= 0) return 0;
  if (step >= worstLineupStep(n)) return n;
  return 1;
}

export function createAwardsController({
  root,
  getLiveEntries,
  isSampleLive,
  getPresentationConfig,
  onLiveLockChange
}) {
  const q = (sel) => root.querySelector(sel);
  const stage = q('.awards-stage');
  const stageWrap = q('[data-awards-fs-target]') || stage?.parentElement;
  const chromeEl = q('[data-awards-chrome]') || q('#awardsChrome');
  const menuBtn = q('[data-awards-menu]');
  const nextBtn = q('[data-awards-next]');
  const backBtn = q('[data-awards-back]');
  const resetBtn = q('[data-awards-reset]');
  const closeBtn = q('[data-awards-close]');
  const fullBtn = q('[data-awards-full]');
  const venueBtn = q('[data-awards-venue]');
  const anonBtn = q('[data-awards-anon]');
  const statusEl = q('[data-awards-status]');
  const sampleBanner = q('[data-awards-sample]');
  const modeBanner = q('[data-awards-mode]');
  const includeLowCheck = q('[data-awards-include-low]');
  const badge = q('#awardsBadge');
  const scoreBox = q('#awardsScore');
  const valueEl = q('#awardsValue');
  const nameEl = q('#awardsName');
  const platinumEl = q('#awardsPlatinum');
  const oeVisual = createOpeningEndingVisual(stage || root);
  const anonEl = q('#awardsAnon');
  const worstSolo = q('#awardsWorstSolo');
  const worstLineup = q('#awardsWorstLineup');
  const worstLabel = q('#awardsWorstLabel');
  const worstScoreEl = q('#awardsWorstScore');
  const worstNums = {
    1: q('[data-worst-num="1"]'),
    2: q('[data-worst-num="2"]'),
    3: q('[data-worst-num="3"]')
  };
  const worstLineupRows = {
    1: q('[data-worst-row="1"]'),
    2: q('[data-worst-row="2"]'),
    3: q('[data-worst-row="3"]')
  };
  const anonNote = q('#awardsAnonNote');
  const titleCard = q('#awardsTitleCard');
  const titleMain = q('#awardsTitleMain');
  const titleSub = q('#awardsTitleSub');
  const titleEvent = q('#awardsTitleEvent');
  const titleDate = q('#awardsTitleDate');
  const titleOrg = q('#awardsTitleOrg');
  const titleThanks = q('#awardsTitleThanks');
  const statsPanel = q('#awardsStats');
  const statsTitle = q('#awardsStatsTitle');
  const statsList = q('#awardsStatsList');
  const statsExtra = q('#awardsStatsExtra');
  const winnersPanel = q('#awardsWinners');
  const winnersList = q('#awardsWinnersList');
  const winnersEmpty = q('#awardsWinnersEmpty');
  const distPanel = q('#awardsDist');
  const distBars = q('#awardsDistBars');
  const distPlatinum = q('#awardsDistPlatinum');
  const distNote = q('#awardsDistNote');
  const customImagePanel = q('#awardsCustomImage');
  const customImageEl = q('#awardsCustomImageEl');
  const customTextPanel = q('#awardsCustomText');
  const customTextTitle = q('#awardsCustomTextTitle');
  const customTextSub = q('#awardsCustomTextSub');
  const customTextBody = q('#awardsCustomTextBody');
  const venueOpenBtn = q('[data-awards-venue-window]');
  const fx = q('#awardsFx');
  const venuePub = createVenuePublisher();
  let customImageObjectUrl = null;

  let lamps = [];
  let timers = [];
  let sequence = [];
  let snapshot = null;
  let index = 0;
  let step = 0;
  let animating = false;
  /** @type {null | { scoresByWorst: Record<number,number|undefined>, revealOrder: number[], count: number, step: number, scores: number[] }} */
  let soloAnon = null;
  let chromeHideTimer = 0;
  let usingTestData = false;
  /** @type {'demo'|'live'|'rehearsal'} */
  let runMode = 'live';
  let liveLocked = false;
  let started = false;
  let open = false;
  let venueWin = null;

  function readConfig() {
    if (typeof getPresentationConfig === 'function') {
      try {
        return getPresentationConfig();
      } catch {
        /* fall through */
      }
    }
    return loadPresentationConfig();
  }

  function setLiveLock(on) {
    liveLocked = !!on;
    if (typeof onLiveLockChange === 'function') onLiveLockChange(liveLocked);
  }

  function setStatus(msg) {
    statusEl.textContent = msg || '';
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
    animating = false;
  }

  /**
   * Score / "COLOR SCORE" visibility is authoritative here.
   * Hide BEFORE clearing text so label never paints without a revealed score.
   * Show only after the numeric value is set (intended reveal step >= 2).
   */
  function setScoreReveal(score) {
    if (score == null || score === '') {
      scoreBox.classList.remove('on');
      valueEl.textContent = '';
      return;
    }
    valueEl.textContent = Number(score).toLocaleString('ja-JP');
    scoreBox.classList.add('on');
  }

  function clearVisuals({ keepFinale = false } = {}) {
    clearTimers();
    oeVisual.stop();
    // Hide score first (instant CSS) before other clears — no fade-out label flicker
    setScoreReveal(null);
    root.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
    if (!keepFinale) fx.classList.remove('active');
    badge.removeAttribute('src');
    badge.alt = '';
    nameEl.textContent = '';
    nameEl.style.fontSize = '';
    if (worstSolo) worstSolo.hidden = true;
    if (worstLineup) worstLineup.hidden = true;
    if (worstLabel) worstLabel.textContent = 'WORST 1';
    if (worstScoreEl) worstScoreEl.textContent = '';
    Object.values(worstNums).forEach((el) => {
      if (el) el.textContent = '';
    });
    anonNote?.classList.remove('on');
    if (titleCard) titleCard.hidden = true;
    if (titleThanks) {
      titleThanks.textContent = '';
      titleThanks.hidden = true;
    }
    if (statsPanel) statsPanel.hidden = true;
    if (statsList) statsList.innerHTML = '';
    if (statsExtra) statsExtra.innerHTML = '';
    if (winnersPanel) winnersPanel.hidden = true;
    if (winnersList) winnersList.innerHTML = '';
    if (distPanel) distPanel.hidden = true;
    if (distBars) distBars.innerHTML = '';
    if (customImagePanel) customImagePanel.hidden = true;
    if (customImageEl) {
      customImageEl.removeAttribute('src');
      customImageEl.alt = '';
    }
    if (customImageObjectUrl) {
      URL.revokeObjectURL(customImageObjectUrl);
      customImageObjectUrl = null;
    }
    if (customTextPanel) customTextPanel.hidden = true;
    [customTextTitle, customTextSub, customTextBody].forEach((el) => {
      if (!el) return;
      el.textContent = '';
      el.hidden = true;
    });
    // Ensure anonymous panel never carries names
    anonEl.setAttribute('aria-label', 'WORST scores (anonymous, no names)');
  }

  function publishVenue() {
    const d = currentItem();
    let lampsOn = 0;
    if (d?.kind === 'top' && step >= 2) lampsOn = lampCountForScore(d.score);
    // Enrich overview/final visible counts from step
    if (d && (d.kind === 'overview' || d.kind === 'final')) {
      d.visibleCount = visibleFieldCount(step, d.fields?.length || 0, d.revealMode);
      d.visibleKeys = (d.fields || []).slice(0, d.visibleCount).map((f) => f.key);
    }
    if (d?.kind === 'distribution') {
      applyDistributionStep(d, step, false);
    }
    if (d?.kind === 'winners') {
      d.revealed = d.revealMode === 'all' ? true : step >= 1;
    }
    const state = buildVenueSafeState({
      item: d,
      step,
      soloAnon,
      lampsOn,
      finale: !!(d?.kind === 'top' && step >= 4)
    });
    venuePub.publish(state);
  }

  function currentItem() {
    return sequence[index] || null;
  }

  function activeAnonItem() {
    if (soloAnon) return soloAnon;
    const d = currentItem();
    return d && d.kind === 'anon' ? d : null;
  }

  function activeAnonStep() {
    if (soloAnon) return soloAnon.step;
    const d = currentItem();
    return d && d.kind === 'anon' ? step : 0;
  }

  function nextNonTopLabel() {
    for (let i = index + 1; i < sequence.length; i += 1) {
      const x = sequence[i];
      if (x.kind === 'top') return `第${x.rank}位`;
      if (x.kind === 'ending') return 'ENDING';
      if (x.kind === 'opening') return 'OPENING';
      if (x.kind === 'anon') return 'WORST';
      if (x.kind === 'overview') return 'OVERVIEW';
      if (x.kind === 'winners') return 'WINNERS';
      if (x.kind === 'distribution') return 'DISTRIBUTION';
      if (x.kind === 'final') return 'FINAL';
      if (x.kind === 'customImage') return 'IMAGE';
      if (x.kind === 'customText') return 'TEXT';
    }
    return null;
  }

  async function showCustomImage(item) {
    if (!customImagePanel) return;
    if (titleCard) titleCard.hidden = true;
    if (statsPanel) statsPanel.hidden = true;
    if (winnersPanel) winnersPanel.hidden = true;
    if (distPanel) distPanel.hidden = true;
    if (customTextPanel) customTextPanel.hidden = true;
    anonEl.classList.remove('on');
    customImagePanel.hidden = false;
    customImagePanel.classList.add('on');
    if (customImageObjectUrl) {
      URL.revokeObjectURL(customImageObjectUrl);
      customImageObjectUrl = null;
    }
    const id = item.imageId || item.settings?.imageId;
    if (!id || !customImageEl) {
      if (customImageEl) customImageEl.alt = '画像未設定';
      return;
    }
    try {
      const url = await getImageObjectUrl(id);
      if (!url) {
        customImageEl.alt = '画像を読み込めません';
        return;
      }
      customImageObjectUrl = url;
      customImageEl.src = url;
      customImageEl.alt = item.settings?.label || 'カスタム画像';
    } catch {
      customImageEl.alt = '画像を読み込めません';
    }
  }

  function showCustomText(item) {
    if (!customTextPanel) return;
    if (titleCard) titleCard.hidden = true;
    if (statsPanel) statsPanel.hidden = true;
    if (winnersPanel) winnersPanel.hidden = true;
    if (distPanel) distPanel.hidden = true;
    if (customImagePanel) customImagePanel.hidden = true;
    anonEl.classList.remove('on');
    const s = item.settings || {};
    const setLine = (el, v) => {
      if (!el) return;
      const t = String(v || '').trim();
      el.textContent = t;
      el.hidden = !t;
    };
    setLine(customTextTitle, s.title);
    setLine(customTextSub, s.subTitle);
    setLine(customTextBody, s.body);
    customTextPanel.hidden = false;
    customTextPanel.classList.add('on');
  }

  function formatStatDisplay(key, value) {
    if (value == null) return '—';
    if (key === 'pct') return '';
    if (typeof value === 'number') return value.toLocaleString('ja-JP');
    return String(value);
  }

  function showOverviewOrFinal(item, targetStep) {
    if (!statsPanel) return;
    if (titleCard) titleCard.hidden = true;
    if (winnersPanel) winnersPanel.hidden = true;
    if (distPanel) distPanel.hidden = true;
    anonEl.classList.remove('on');
    statsPanel.hidden = false;
    statsPanel.classList.add('on');
    if (statsTitle) statsTitle.textContent = item.kind === 'overview' ? 'OVERVIEW' : 'FINAL RESULTS';
    const n = visibleFieldCount(targetStep, item.fields.length, item.revealMode);
    item.visibleCount = n;
    item.visibleKeys = item.fields.slice(0, n).map((f) => f.key);
    if (statsList) {
      statsList.innerHTML = item.fields
        .slice(0, n)
        .filter((f) => f.key !== 'pct')
        .map(
          (f) =>
            `<li><span class="stats-label">${f.label}</span><span class="stats-value">${formatStatDisplay(f.key, item.values[f.key])}</span></li>`
        )
        .join('');
    }
    if (statsExtra) {
      if (item.visibleKeys.includes('pct') && Array.isArray(item.values.pct)) {
        statsExtra.innerHTML = `<ul class="stats-pct">${item.values.pct
          .map(
            (r) =>
              `<li><span style="color:${r.hex}">${r.en}</span> ${r.pct}%</li>`
          )
          .join('')}</ul>`;
      } else {
        statsExtra.innerHTML = '';
      }
    }
  }

  function applyDistributionStep(item, targetStep, render = true) {
    const mode = item.revealMode;
    const bandMax = item.bands?.length || 0;
    if (mode === 'all') {
      item.visibleBands = bandMax;
      item.platinumRevealed = !!item.showPlatinum;
    } else if (targetStep <= 0) {
      item.visibleBands = 0;
      item.platinumRevealed = false;
    } else if (targetStep <= bandMax) {
      item.visibleBands = targetStep;
      item.platinumRevealed = false;
    } else {
      item.visibleBands = bandMax;
      item.platinumRevealed = !!item.showPlatinum;
    }
    if (!render || !distPanel) return;
    if (titleCard) titleCard.hidden = true;
    if (statsPanel) statsPanel.hidden = true;
    if (winnersPanel) winnersPanel.hidden = true;
    anonEl.classList.remove('on');
    distPanel.hidden = false;
    distPanel.classList.add('on');
    const bands = (item.bands || []).slice(0, item.visibleBands || 0);
    if (distBars) {
      distBars.innerHTML = bands
        .map((b) => {
          const countPart = item.showCounts ? `<span class="dist-count">${b.count}</span>` : '';
          const pctPart = item.showPct ? `<span class="dist-pct">${b.pct}%</span>` : '';
          const bar = item.showChart
            ? `<span class="dist-bar" style="width:${Math.max(4, b.pct)}%;background:${b.hex}"></span>`
            : '';
          return `<li><span class="dist-name" style="color:${b.hex}">${b.en}</span>${bar}${countPart}${pctPart}</li>`;
        })
        .join('');
    }
    if (distPlatinum) {
      if (item.showPlatinum && item.platinumRevealed) {
        distPlatinum.hidden = false;
        distPlatinum.textContent = `PLATINUM（PURPLE内） ${item.platinum} 人`;
      } else {
        distPlatinum.hidden = true;
        distPlatinum.textContent = '';
      }
    }
    if (distNote) {
      distNote.hidden = !item.noteRounding;
      distNote.textContent = item.noteRounding ? '※ 割合は四捨五入のため合計が100%にならない場合があります' : '';
    }
  }

  function showWinners(item, targetStep) {
    if (!winnersPanel) return;
    if (titleCard) titleCard.hidden = true;
    if (statsPanel) statsPanel.hidden = true;
    if (distPanel) distPanel.hidden = true;
    anonEl.classList.remove('on');
    // Ensure BEST overlays never linger under winners
    badge.classList.remove('on');
    badge.removeAttribute('src');
    setScoreReveal(null);
    nameEl.classList.remove('on');
    platinumEl.classList.remove('on');
    nameEl.textContent = '';
    lamps.forEach((l) => l.classList.remove('on'));
    winnersPanel.hidden = false;
    winnersPanel.classList.add('on');
    const show = item.revealMode === 'all' || targetStep >= 1;
    item.revealed = show;
    if (winnersEmpty) {
      winnersEmpty.hidden = !(item.empty || !item.people?.length);
      winnersEmpty.textContent = 'BEST が無効、または受賞者がいません';
    }
    if (winnersList) {
      winnersList.innerHTML = show
        ? (item.people || [])
            .map((p) => {
              const plat = item.showPlatinum && p.platinum ? '<span class="win-plat">PLATINUM</span>' : '';
              return `<li>
                <img class="win-badge" src="${BADGE_SRC[p.rank] || BADGE_SRC[5]}" alt="第${p.rank}位" width="48" height="48">
                <span class="win-rank">${p.rank}</span>
                <span class="win-name">${escapeHtml(p.name)}</span>
                <span class="win-score">${Number(p.score).toLocaleString('ja-JP')}</span>
                ${plat}
              </li>`;
            })
            .join('')
        : '';
    }
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }

  function distMaxStep(item) {
    if (item.revealMode === 'all') return 0;
    const bands = item.bands?.length || 0;
    return bands + (item.showPlatinum ? 1 : 0);
  }

  function updateChromeLabels() {
    const d = currentItem();
    const anon = activeAnonItem();
    const anonStep = activeAnonStep();
    const atStart = !soloAnon && index === 0 && step === 0;
    backBtn.disabled = animating || (soloAnon ? anonStep === 0 : atStart);
    nextBtn.disabled = animating;

    if (soloAnon || (d && d.kind === 'anon')) {
      const count = anon?.count || MAX_WORST_COUNT;
      const order = anon?.revealOrder || worstRevealOrder(count, 'countdown');
      const lineupAt = worstLineupStep(count);
      if (anonStep === 0) {
        const first = order[0];
        nextBtn.textContent = `WORST ${first} を発表 ▶`;
        setStatus('WORST発表前（氏名は出しません）');
      } else if (anonStep >= 1 && anonStep <= count) {
        const shown = order[anonStep - 1];
        if (anonStep < count) {
          nextBtn.textContent = `WORST ${order[anonStep]} を発表 ▶`;
        } else {
          nextBtn.textContent = 'WORST一覧 ▶';
        }
        setStatus(`WORST ${shown} 表示中（氏名なし）`);
      } else if (anonStep >= lineupAt) {
        if (soloAnon) {
          nextBtn.textContent = 'WORSTを閉じる ▶';
          setStatus('WORST一覧（氏名なし）');
        } else if (index < sequence.length - 1) {
          const nxt = nextNonTopLabel() || '次へ';
          nextBtn.textContent = `${nxt}へ ▶`;
          setStatus('WORST一覧 → 次スライド');
        } else {
          nextBtn.textContent = '発表完了';
          nextBtn.disabled = true;
          setStatus('WORST一覧表示中（氏名なし）');
          return;
        }
      }
      return;
    }

    if (!d) {
      nextBtn.textContent = 'データなし';
      nextBtn.disabled = true;
      return;
    }

    if (d.kind === 'opening' || d.kind === 'customImage' || d.kind === 'customText') {
      if (d.kind === 'opening' && oeVisual.isActive() && !oeVisual.isFinished()) {
        nextBtn.textContent = '演出をスキップ ▶';
        nextBtn.disabled = false;
        setStatus('OPENING · 演出中');
        return;
      }
      const label =
        d.kind === 'opening' ? 'OPENING' : d.kind === 'customImage' ? 'CUSTOM IMAGE' : 'CUSTOM TEXT';
      nextBtn.textContent = index < sequence.length - 1 ? '次へ ▶' : '発表完了';
      nextBtn.disabled = index >= sequence.length - 1;
      setStatus(label);
      return;
    }

    if (d.kind === 'ending') {
      if (oeVisual.isActive() && !oeVisual.isFinished()) {
        nextBtn.textContent = '演出をスキップ ▶';
        nextBtn.disabled = false;
        setStatus('ENDING · 演出中');
        return;
      }
      if (index < sequence.length - 1) {
        nextBtn.textContent = `${nextNonTopLabel() || '次'}へ ▶`;
        nextBtn.disabled = false;
        setStatus('ENDING（後続スライドあり）');
      } else {
        nextBtn.textContent = '発表完了（終了ボタンで閉じる）';
        nextBtn.disabled = true;
        setStatus('ENDING · 維持（自動終了なし）');
      }
      return;
    }

    if (d.kind === 'overview' || d.kind === 'final') {
      const max = d.revealMode === 'all' ? 0 : d.fields.length;
      if (step < max) {
        nextBtn.textContent = '次の項目 ▶';
        setStatus(`${d.kind === 'overview' ? 'OVERVIEW' : 'FINAL'} · 段階 ${step}/${max}`);
      } else if (index < sequence.length - 1) {
        nextBtn.textContent = `${nextNonTopLabel() || '次'}へ ▶`;
        setStatus(d.kind === 'overview' ? 'OVERVIEW' : 'FINAL RESULTS');
      } else {
        nextBtn.textContent = '発表完了';
        nextBtn.disabled = true;
      }
      return;
    }

    if (d.kind === 'distribution') {
      const max = distMaxStep(d);
      if (step < max) {
        nextBtn.textContent = '次のカラー ▶';
        setStatus(`COLOR DISTRIBUTION · ${step}/${max}`);
      } else if (index < sequence.length - 1) {
        nextBtn.textContent = `${nextNonTopLabel() || '次'}へ ▶`;
        setStatus('COLOR DISTRIBUTION');
      } else {
        nextBtn.textContent = '発表完了';
        nextBtn.disabled = true;
      }
      return;
    }

    if (d.kind === 'winners') {
      if (d.revealMode !== 'all' && step < 1) {
        nextBtn.textContent = '受賞者一覧を表示 ▶';
        setStatus('WINNERS');
      } else if (index < sequence.length - 1) {
        nextBtn.textContent = `${nextNonTopLabel() || '次'}へ ▶`;
        setStatus('WINNERS');
      } else {
        nextBtn.textContent = '発表完了';
        nextBtn.disabled = true;
      }
      return;
    }

    if (step === 0) nextBtn.textContent = `① 第${d.rank}位を発表 ▶`;
    else if (step === 1) nextBtn.textContent = '② スコア発表 ▶';
    else if (step === 2) nextBtn.textContent = '③ 受賞者発表 ▶';
    else if (step === 3) {
      if (d.rank === 1) nextBtn.textContent = '④ Grand Finale ▶';
      else {
        const nxt = nextNonTopLabel();
        nextBtn.textContent = nxt ? `次へ（${nxt}） ▶` : '次へ ▶';
      }
    } else if (step === 4) {
      // After Finale — may continue (countup) or finish
      const nxt = nextNonTopLabel();
      if (nxt) {
        nextBtn.textContent = `Finale後 · ${nxt}へ ▶`;
        setStatus('Grand Finale · 続行可');
      } else {
        nextBtn.textContent = '表彰完了 ✓';
        nextBtn.disabled = true;
        setStatus('Congratulations!');
      }
      return;
    }
    nextBtn.disabled = animating;
    setStatus(`第${d.rank}位 · ステップ ${step}/3${d.rank === 1 && step >= 3 ? '（Finale可）' : ''}`);
  }

  function fillTitleCard(settings, { ending = false } = {}) {
    const settleUi = () => {
      updateChromeLabels();
      publishVenue();
    };
    // New OPENING/ENDING visual (angled art + individual LED masks)
    if (ending) oeVisual.startEnding(settings, { onSettle: settleUi });
    else oeVisual.startOpening(settings, { onSettle: settleUi });
  }

  function prepareItem() {
    clearVisuals();
    step = 0;
    soloAnon = null;
    const d = currentItem();
    if (d?.kind === 'opening') fillTitleCard(d.settings, { ending: false });
    if (d?.kind === 'ending') fillTitleCard(d.settings, { ending: true });
    if (d?.kind === 'customImage') showCustomImage(d);
    if (d?.kind === 'customText') showCustomText(d);
    if (d?.kind === 'overview' || d?.kind === 'final') {
      if (d.revealMode === 'all') showOverviewOrFinal(d, d.fields.length);
      else showOverviewOrFinal(d, 0);
    }
    if (d?.kind === 'distribution') applyDistributionStep(d, d.revealMode === 'all' ? 99 : 0, true);
    if (d?.kind === 'winners') showWinners(d, d.revealMode === 'all' ? 1 : 0);
    updateChromeLabels();
    publishVenue();
    try {
      savePresentationProgress({ index, step, kind: d?.kind || null, at: Date.now() });
    } catch {
      /* ignore */
    }
  }

  /**
   * WORST staged reveal (never names / emblems).
   * Solo order follows revealOrder; then lineup of all 1..count.
   */
  function showAnonAtStep(targetStep, item) {
    const count = item?.count || MAX_WORST_COUNT;
    const order = item?.revealOrder || worstRevealOrder(count, 'countdown');
    const ranks = item?.scoresByWorst || worstRanksFromLowest3(item?.scores || []);
    const lineupAt = worstLineupStep(count);

    // Never write names into this panel
    nameEl.textContent = '';
    nameEl.classList.remove('on');
    badge.removeAttribute('src');
    badge.alt = '';
    badge.classList.remove('on');
    setScoreReveal(null);
    platinumEl.classList.remove('on');
    if (titleCard) titleCard.hidden = true;

    if (worstSolo) worstSolo.hidden = true;
    if (worstLineup) worstLineup.hidden = true;
    if (worstScoreEl) worstScoreEl.textContent = '';
    Object.values(worstNums).forEach((el) => {
      if (el) el.textContent = '';
    });

    if (targetStep <= 0) {
      anonEl.classList.remove('on');
      anonNote?.classList.remove('on');
      return;
    }

    anonEl.classList.add('on');
    anonNote?.classList.add('on');

    const fmt = (v) => (v == null ? '' : Number(v).toLocaleString('ja-JP'));

    if (targetStep >= 1 && targetStep <= count) {
      const n = order[targetStep - 1];
      if (worstSolo) worstSolo.hidden = false;
      if (worstLabel) worstLabel.textContent = `WORST ${n}`;
      if (worstScoreEl) worstScoreEl.textContent = fmt(ranks[n]);
      return;
    }

    if (targetStep >= lineupAt) {
      if (worstLineup) worstLineup.hidden = false;
      for (let i = 1; i <= MAX_WORST_COUNT; i += 1) {
        const row = worstLineupRows[i];
        if (row) row.hidden = i > count;
        if (worstNums[i]) worstNums[i].textContent = i <= count ? fmt(ranks[i]) : '';
      }
    }
  }

  function showTopAtStep(targetStep, { animateLed = false } = {}) {
    const d = currentItem();
    if (!d || d.kind !== 'top') return;
    clearVisuals({ keepFinale: targetStep >= 4 });

    if (targetStep >= 1) {
      badge.src = BADGE_SRC[d.rank] || BADGE_SRC[5];
      badge.alt = `第${d.rank}位エンブレム`;
      badge.classList.add('on');
    }
    if (targetStep >= 2) {
      const n = lampCountForScore(d.score);
      if (animateLed) {
        animating = true;
        nextBtn.disabled = true;
        backBtn.disabled = true;
        lamps.slice(0, n).forEach((l, i) => {
          timers.push(setTimeout(() => l.classList.add('on'), i * 110));
        });
        timers.push(
          setTimeout(() => {
            setScoreReveal(d.score);
            if (d.score >= 1000) platinumEl.classList.add('on');
            animating = false;
            step = 2;
            updateChromeLabels();
            publishVenue();
          }, n * 110 + 100)
        );
        return;
      }
      lamps.slice(0, n).forEach((l) => l.classList.add('on'));
      setScoreReveal(d.score);
      if (d.score >= 1000) platinumEl.classList.add('on');
    }
    if (targetStep >= 3) {
      fitNameFont(nameEl, `${d.name} 様`);
      nameEl.classList.add('on');
    }
    if (targetStep >= 4) {
      fx.classList.add('active');
    }
  }

  function advance() {
    if (animating) return;
    started = true;

    // Independent WORST-only module (staged, names never enter DOM)
    if (soloAnon) {
      const maxStep = worstLineupStep(soloAnon.count);
      if (soloAnon.step < maxStep) {
        soloAnon.step += 1;
        showAnonAtStep(soloAnon.step, soloAnon);
        updateChromeLabels();
        publishVenue();
        return;
      }
      soloAnon = null;
      clearVisuals();
      const d = currentItem();
      if (d && d.kind === 'top' && step > 0) showTopAtStep(step, { animateLed: false });
      else if (d?.kind === 'opening') fillTitleCard(d.settings);
      else if (d?.kind === 'ending') fillTitleCard(d.settings, { ending: true });
      else prepareItem();
      updateChromeLabels();
      publishVenue();
      return;
    }

    const d = currentItem();
    if (!d) return;

    if (d.kind === 'opening' || d.kind === 'customImage' || d.kind === 'customText') {
      if (d.kind === 'opening' && oeVisual.isActive() && !oeVisual.isFinished()) {
        oeVisual.snapToEnd();
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (d.kind === 'ending') {
      if (oeVisual.isActive() && !oeVisual.isFinished()) {
        oeVisual.snapToEnd();
        updateChromeLabels();
        publishVenue();
        return;
      }
      // Prefer ENDING last; if user placed slides after it, allow continue (no loop back).
      // Never auto-return to admin / never black out — hold until operator closes.
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (d.kind === 'overview' || d.kind === 'final') {
      const max = d.revealMode === 'all' ? 0 : d.fields.length;
      if (step < max) {
        step += 1;
        showOverviewOrFinal(d, step);
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (d.kind === 'distribution') {
      const max = distMaxStep(d);
      if (step < max) {
        step += 1;
        applyDistributionStep(d, step, true);
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (d.kind === 'winners') {
      if (d.revealMode !== 'all' && step < 1) {
        step = 1;
        showWinners(d, 1);
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (d.kind === 'anon') {
      const maxStep = worstLineupStep(d.count);
      if (step < maxStep) {
        step += 1;
        showAnonAtStep(step, d);
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (step === 0) {
      showTopAtStep(1);
      step = 1;
      updateChromeLabels();
      publishVenue();
    } else if (step === 1) {
      showTopAtStep(2, { animateLed: true });
      // step set when animation completes — also publish there
    } else if (step === 2) {
      showTopAtStep(3);
      step = 3;
      updateChromeLabels();
      publishVenue();
    } else if (step === 3) {
      if (d.rank !== 1) {
        index += 1;
        prepareItem();
      } else {
        showTopAtStep(4);
        step = 4;
        updateChromeLabels();
        publishVenue();
      }
    } else if (step === 4) {
      // Countup: Finale first, then continue to remaining ranks / ending
      if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
    }
  }

  function goBack() {
    if (animating) return;

    if (soloAnon) {
      if (soloAnon.step > 0) {
        soloAnon.step -= 1;
        showAnonAtStep(soloAnon.step, soloAnon);
      } else {
        soloAnon = null;
        clearVisuals();
        const d = currentItem();
        if (d && d.kind === 'top' && step > 0) showTopAtStep(step, { animateLed: false });
        else if (d?.kind === 'opening') fillTitleCard(d.settings);
        else if (d?.kind === 'ending') fillTitleCard(d.settings, { ending: true });
      }
      updateChromeLabels();
      return;
    }

    const d = currentItem();
    if (!d) return;

    if (
      d.kind === 'opening' ||
      d.kind === 'ending' ||
      d.kind === 'customImage' ||
      d.kind === 'customText' ||
      d.kind === 'overview' ||
      d.kind === 'final' ||
      d.kind === 'distribution' ||
      d.kind === 'winners'
    ) {
      if (step > 0 && (d.kind === 'overview' || d.kind === 'final' || d.kind === 'distribution' || d.kind === 'winners')) {
        step -= 1;
        if (d.kind === 'overview' || d.kind === 'final') showOverviewOrFinal(d, step);
        else if (d.kind === 'distribution') applyDistributionStep(d, step, true);
        else showWinners(d, step);
        updateChromeLabels();
        publishVenue();
        return;
      }
      if (index === 0) return;
      index -= 1;
      restorePrevItem();
      return;
    }

    if (step > 0) {
      step -= 1;
      if (d.kind === 'anon') {
        showAnonAtStep(step, d);
      } else if (step === 0) {
        clearVisuals();
      } else {
        showTopAtStep(step, { animateLed: false });
      }
      updateChromeLabels();
      publishVenue();
      return;
    }

    if (index === 0) return;
    index -= 1;
    restorePrevItem();
  }

  function restorePrevItem() {
    const prev = currentItem();
    clearVisuals();
    if (prev.kind === 'anon') {
      step = worstLineupStep(prev.count);
      showAnonAtStep(step, prev);
    } else if (prev.kind === 'opening') {
      step = 0;
      fillTitleCard(prev.settings);
    } else if (prev.kind === 'ending') {
      step = 0;
      fillTitleCard(prev.settings, { ending: true });
    } else if (prev.kind === 'customImage') {
      step = 0;
      showCustomImage(prev);
    } else if (prev.kind === 'customText') {
      step = 0;
      showCustomText(prev);
    } else if (prev.kind === 'overview' || prev.kind === 'final') {
      step = prev.revealMode === 'all' ? 0 : prev.fields.length;
      showOverviewOrFinal(prev, step || prev.fields.length);
    } else if (prev.kind === 'distribution') {
      step = distMaxStep(prev);
      applyDistributionStep(prev, step || 99, true);
    } else if (prev.kind === 'winners') {
      step = prev.revealMode === 'all' ? 0 : 1;
      showWinners(prev, 1);
    } else {
      step = prev.rank === 1 ? 4 : 3;
      showTopAtStep(step, { animateLed: false });
    }
    updateChromeLabels();
    publishVenue();
  }

  function hardReset() {
    soloAnon = null;
    clearVisuals();
    index = 0;
    step = 0;
    started = false;
    prepareItem();
    const modeLabel =
      runMode === 'demo' ? 'DEMO' : runMode === 'rehearsal' ? 'REHEARSAL' : 'LIVE';
    setStatus(`${modeLabel} · 最初から`);
  }

  function requestReset() {
    if (!started && index === 0 && step === 0) {
      hardReset();
      return;
    }
    const live = runMode === 'live' && !usingTestData;
    if (live) {
      const ok = confirm(
        'LIVE発表の途中です。最初からやり直しますか？\n（誤操作防止の確認です。データ自体は消えません）'
      );
      if (!ok) return;
    } else if (started) {
      if (!confirm('発表を最初からに戻しますか？')) return;
    }
    hardReset();
  }

  function applySnapshot(snap, { test = false, deck = null, includeLowestFirst = false } = {}) {
    snapshot = snap;
    usingTestData = !!test;
    if (sampleBanner) {
      sampleBanner.hidden = !(test || runMode === 'demo' || runMode === 'rehearsal');
      if (runMode === 'rehearsal') {
        sampleBanner.textContent = 'REHEARSAL — 実データの読取専用スナップショット（書換えません）';
      } else if (test || runMode === 'demo') {
        sampleBanner.textContent = 'TEST / SAMPLE DATA — 本番の測定データは変更していません';
      }
    }
    if (modeBanner) {
      modeBanner.hidden = false;
      modeBanner.textContent =
        runMode === 'demo'
          ? 'DEMO MODE — 架空データ（本番と分離）'
          : runMode === 'rehearsal'
            ? 'REHEARSAL MODE — 読取専用（会場にはモード非表示）'
            : 'LIVE MODE — 開始時点で確定';
    }
    if (deck) {
      sequence = buildAwardsSequence(snap, { deck });
    } else {
      sequence = buildAwardsSequence(snap, { includeLowestFirst });
    }
    hardReset();
    if (!sequence.length) {
      setStatus('表彰対象がありません');
      nextBtn.disabled = true;
    }
  }

  function beginFromEntries(entries, { test = false, mode = 'live' } = {}) {
    runMode = mode === 'demo' ? 'demo' : mode === 'rehearsal' ? 'rehearsal' : 'live';
    const cfg = readConfig();
    const playable = enabledPlayableSlides(cfg);
    const hasWorst = playable.some((s) => s.type === 'worst');
    const hasBest = playable.some((s) => s.type === 'best');
    const worstSlide = playable.find((s) => s.type === 'worst');
    const bestSlide = playable.find((s) => s.type === 'best');
    const winnersSlide = playable.find((s) => s.type === 'winners');
    const lowCount = hasWorst
      ? clampWorstCount(worstSlide.settings?.count)
      : MAX_WORST_COUNT;
    const topCount = hasBest
      ? clampBestCount(bestSlide.settings?.count)
      : winnersSlide
        ? MAX_BEST_COUNT
        : MAX_BEST_COUNT;

    // Legacy checkbox when deck has no worst: optional include
    let deck = playable;
    if (!hasWorst && includeLowCheck?.checked) {
      deck = [
        {
          type: 'worst',
          enabled: true,
          settings: { count: MAX_WORST_COUNT, order: 'countdown' }
        },
        ...playable
      ];
    }

    const pf = validatePresentationStart(entries, cfg, { mode: runMode });
    if (!pf.ok) {
      alert(`発表を開始できません:\n- ${pf.blockers.join('\n- ')}`);
      return false;
    }
    if (pf.warnings.length) {
      const ok = confirm(
        `開始前の確認:\n- ${pf.warnings.join('\n- ')}\n\n同点は自動では決めません。このまま開始しますか？`
      );
      if (!ok) return false;
    }

    const snap = freezeAwardsSnapshot(entries, { topCount, lowCount });
    applySnapshot(snap, {
      test: test || runMode === 'demo',
      deck
    });
    // LIVE and REHEARSAL lock edits; DEMO does not touch live storage
    if (runMode === 'live' || runMode === 'rehearsal') setLiveLock(true);
    else setLiveLock(false);
    return true;
  }

  /**
   * @param {{ test?: boolean, mode?: 'demo'|'live'|'rehearsal' }} opts
   */
  function openAwards({ test = false, mode } = {}) {
    const resolvedMode = mode || (test ? 'demo' : 'live');
    let entries;
    if (resolvedMode === 'demo' || test) {
      entries = buildSampleEntries(30);
    } else {
      // LIVE and REHEARSAL both read current live entries into a frozen snapshot
      entries = typeof getLiveEntries === 'function' ? getLiveEntries() : [];
    }
    if (
      !beginFromEntries(entries, {
        test: resolvedMode === 'demo' || test,
        mode: resolvedMode
      })
    ) {
      return false;
    }
    open = true;
    soloAnon = null;
    root.classList.add('open');
    root.classList.remove('venue', 'chrome-visible', 'is-fullscreen');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    hideChromeSoon(0);
    publishVenue();
    return true;
  }

  function openVenueWindow() {
    try {
      venueWin = window.open(
        './venue.html',
        'prysmAwardsVenue',
        'popup=yes,width=1280,height=720'
      );
      // Re-publish shortly so the new window catches state
      setTimeout(() => publishVenue(), 400);
      setTimeout(() => publishVenue(), 1200);
      showChrome(3500);
      setStatus('会場ビューを開きました（許可済み情報のみ送信）');
    } catch {
      alert('会場ビューを開けませんでした。ポップアップを許可してください。');
    }
  }

  function closeAwards() {
    if (animating) return;
    if ((runMode === 'live' || runMode === 'rehearsal') && started) {
      const label = runMode === 'live' ? 'LIVE' : 'REHEARSAL';
      const ok = confirm(
        `${label}発表を終了しますか？\n（スナップショットは破棄されます。測定データは残ります）`
      );
      if (!ok) return;
    }
    clearVisuals();
    soloAnon = null;
    setLedDebug(false);
    open = false;
    setLiveLock(false);
    venuePub.publish({ type: 'idle' });
    clearPresentationProgress();
    root.classList.remove('open', 'venue', 'chrome-visible', 'is-fullscreen');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    exitElementFullscreen().catch(() => {});
  }

  function removeLedDebugMarks() {
    stage.querySelectorAll('svg.awards-lamps .lamp-debug').forEach((el) => el.remove());
  }

  function injectLedDebugMarks() {
    const svg = stage.querySelector('svg.awards-lamps');
    if (!svg || svg.querySelector('.lamp-debug')) return;
    const ns = 'http://www.w3.org/2000/svg';
    lamps.forEach((lamp) => {
      const n = lamp.getAttribute('data-lamp') || '';
      const t = lamp.getAttribute('transform') || '';
      const m = t.match(/rotate\(([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\)/);
      if (!m) return;
      const cx = Number(m[2]);
      const cy = Number(m[3]);
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'lamp-debug');
      g.setAttribute('data-lamp', n);
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', String(cx));
      circle.setAttribute('cy', String(cy));
      circle.setAttribute('r', '4');
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', '#fff');
      circle.setAttribute('stroke-width', '1.5');
      const text = document.createElementNS(ns, 'text');
      text.setAttribute('x', String(cx));
      text.setAttribute('y', String(cy - 18));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', '#fff');
      text.setAttribute('font-size', '16');
      text.setAttribute('font-family', 'monospace');
      text.setAttribute('font-weight', '700');
      text.textContent = n;
      g.append(circle, text);
      svg.appendChild(g);
    });
  }

  function setLedDebug(enabled) {
    const ledDebug = q('[data-awards-led-debug]');
    const ledTools = q('[data-awards-led-debug-tools]');
    const panel = q('[data-awards-led-debug-panel]');
    if (ledDebug) ledDebug.checked = !!enabled;
    root.classList.toggle('led-debug', !!enabled);
    if (ledTools) ledTools.hidden = !enabled;
    if (!enabled) {
      removeLedDebugMarks();
      root.classList.remove('all-lamps-on', 'all-lamps-off');
      if (panel) panel.open = false;
    } else {
      injectLedDebugMarks();
    }
  }

  function showChrome(ms = 3000) {
    root.classList.add('chrome-visible');
    root.classList.remove('venue');
    clearTimeout(chromeHideTimer);
    if (ms > 0) {
      chromeHideTimer = setTimeout(() => {
        if (!chromeEl?.matches(':focus-within')) hideChromeSoon(0);
      }, ms);
    }
  }

  function hideChromeSoon(delay = 0) {
    clearTimeout(chromeHideTimer);
    const run = () => {
      root.classList.remove('chrome-visible');
      root.classList.add('venue');
      setLedDebug(false);
    };
    if (delay > 0) chromeHideTimer = setTimeout(run, delay);
    else run();
  }

  function toggleVenueChrome() {
    if (root.classList.contains('chrome-visible')) hideChromeSoon(0);
    else showChrome(4000);
  }

  function isIosLike() {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPod/i.test(ua)) return true;
    // iPadOS 13+ may report as MacIntel with touch
    if (/iPad/i.test(ua)) return true;
    if (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1) return true;
    return false;
  }

  function getFullscreenElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function supportsElementFullscreen() {
    // iPhone/iPad Safari: Element.requestFullscreen is missing or unreliable (video-oriented).
    if (isIosLike()) return false;
    if (document.fullscreenEnabled === false && document.webkitFullscreenEnabled === false) {
      return false;
    }
    return !!(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      Element.prototype.requestFullscreen ||
      Element.prototype.webkitRequestFullscreen ||
      Element.prototype.webkitRequestFullScreen
    );
  }

  function fullscreenRequestFn(el) {
    return (
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.webkitRequestFullScreen ||
      null
    );
  }

  function exitElementFullscreen() {
    const exit =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.webkitCancelFullScreen ||
      null;
    if (!exit || !getFullscreenElement()) return Promise.resolve();
    return Promise.resolve(exit.call(document));
  }

  function enterFullscreenFallback(reason) {
    hideChromeSoon(0);
    const tip = isIosLike()
      ? 'iPhone/iPadのSafariはブラウザ全画面に制限があります。操作パネルを隠し、横向き表示を推奨します。「操作」ボタンでパネル再表示できます。'
      : 'この環境ではブラウザ全画面を開始できません。操作パネルを隠しました。MacのChrome/Safariで再試行するか、ブラウザ自体の全画面も併用してください。';
    setStatus(reason ? `${tip}（${reason}）` : tip);
  }

  async function requestFullscreen() {
    // Toggle off if already fullscreen — do not reset ceremony step/LEDs
    if (getFullscreenElement()) {
      try {
        await exitElementFullscreen();
        root.classList.remove('is-fullscreen');
        if (fullBtn) fullBtn.textContent = '全画面';
        setStatus('全画面を終了しました（進行位置はそのまま）');
      } catch {
        setStatus('全画面を終了できませんでした');
      }
      return;
    }

    if (!supportsElementFullscreen()) {
      enterFullscreenFallback();
      return;
    }

    hideChromeSoon(0);
    // Prefer slide wrapper (letterboxed). Fall back to stage, then root.
    const targets = [stageWrap, stage, root].filter(Boolean);
    let lastMsg = '';
    for (const el of targets) {
      const req = fullscreenRequestFn(el);
      if (!req) continue;
      try {
        const ret = req.call(el);
        if (ret && typeof ret.then === 'function') await ret;
        if (!getFullscreenElement()) {
          await new Promise((r) => setTimeout(r, 50));
        }
        if (getFullscreenElement()) {
          root.classList.add('is-fullscreen');
          if (fullBtn) fullBtn.textContent = '全画面終了';
          setStatus('全画面表示中（Esc または「全画面終了」／進行は維持）');
          return;
        }
        lastMsg = 'fullscreenElement未設定';
      } catch (err) {
        lastMsg = (err && err.message) || 'requestFullscreen rejected';
      }
    }
    enterFullscreenFallback(lastMsg ? 'ブラウザが全画面を拒否しました' : '');
  }

  function showLowestOnly() {
    if (!snapshot) {
      setStatus('先に表彰を開始してください');
      return;
    }
    // Staged solo module — scores only, never names
    nameEl.textContent = '';
    nameEl.classList.remove('on');
    badge.alt = '';
    badge.classList.remove('on');
    const count = clampWorstCount(snapshot.lowCount || MAX_WORST_COUNT);
    const byLabel = snapshot.worstByLabel || worstRanksFromLowest3(snapshot.lowest3Scores);
    soloAnon = {
      scores: snapshot.lowest3Scores.slice(),
      scoresByWorst: pickWorstLabels(byLabel, count),
      revealOrder: worstRevealOrder(count, 'countdown'),
      count,
      step: 0
    };
    showAnonAtStep(0, soloAnon);
    updateChromeLabels();
    showChrome(3500);
  }

  function onKey(e) {
    if (!open) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
      // Allow Space on focused next button via click; block duplicate stage advance when typing
      if (tag !== 'BUTTON') return;
    }
    if (e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!nextBtn.disabled) advance();
    } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
      e.preventDefault();
      if (!backBtn.disabled) goBack();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (getFullscreenElement()) {
        exitElementFullscreen().catch(() => {});
        return;
      }
      if (root.classList.contains('chrome-visible')) {
        hideChromeSoon(0);
        return;
      }
      closeAwards();
    }
  }

  function initDom() {
    // Inject LED SVG once, immediately after background so both share the stage box.
    if (!stage.querySelector('svg.awards-lamps')) {
      const bg = stage.querySelector('.awards-bg');
      if (bg) bg.insertAdjacentHTML('afterend', LAMP_SVG);
      else stage.insertAdjacentHTML('afterbegin', LAMP_SVG);
    }
    lamps = [...stage.querySelectorAll('svg.awards-lamps .lamp')];

    // Particle glints (Grand Finale) — same recipe as reference
    if (!fx.querySelector('.glint')) {
      for (let i = 0; i < 70; i++) {
        const el = document.createElement('i');
        el.className = 'glint';
        let x = 3 + ((i * 17.153) % 94);
        let y = 4 + ((i * 23.17) % 92);
        const s = i % 7 === 0 ? 9 : 1.2 + (i % 5) * 0.6;
        if (x > 45 && x < 80 && y > 35 && y < 60) continue;
        el.style.cssText = `left:${x}%;top:${y}%;width:${s}%;aspect-ratio:1;transform:translate(-50%,-50%);--delay:${(i * 0.217) % 1.6}s`;
        fx.append(el);
      }
    }

    const ledDebug = q('[data-awards-led-debug]');
    const ledTools = q('[data-awards-led-debug-tools]');
    const lampsAll = q('[data-awards-lamps-all]');
    const lampsOff = q('[data-awards-lamps-off]');
    const lampsScore = q('[data-awards-lamps-score]');

    // Debug overlays are opt-in only; default off and absent from SVG.
    setLedDebug(false);
    ledDebug?.addEventListener('change', () => {
      // Ignore opt-in while venue chrome is hidden.
      if (root.classList.contains('venue')) {
        setLedDebug(false);
        return;
      }
      setLedDebug(!!ledDebug.checked);
    });
    lampsAll?.addEventListener('click', (e) => {
      e.stopPropagation();
      root.classList.add('all-lamps-on');
      root.classList.remove('all-lamps-off');
      lamps.forEach((l) => l.classList.add('on'));
    });
    lampsOff?.addEventListener('click', (e) => {
      e.stopPropagation();
      root.classList.add('all-lamps-off');
      root.classList.remove('all-lamps-on');
      lamps.forEach((l) => l.classList.remove('on'));
    });
    lampsScore?.addEventListener('click', (e) => {
      e.stopPropagation();
      root.classList.remove('all-lamps-on', 'all-lamps-off');
      // Re-apply current reveal step lighting without advancing
      const d = currentItem();
      lamps.forEach((l) => l.classList.remove('on'));
      if (d && d.kind === 'top' && step >= 2) {
        const n = lampCountForScore(d.score);
        lamps.slice(0, n).forEach((l) => l.classList.add('on'));
      }
    });

    // Panel clicks must never advance the ceremony
    chromeEl?.addEventListener('click', (e) => e.stopPropagation());
    chromeEl?.addEventListener('pointerdown', (e) => e.stopPropagation());

    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      advance();
      showChrome(3500);
    });
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      goBack();
      showChrome(3500);
    });
    resetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      requestReset();
      showChrome(3500);
    });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAwards();
    });
    fullBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      // Keep the call on the click stack for user-gesture / transient activation.
      requestFullscreen();
    });
    venueBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleVenueChrome();
    });
    anonBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showLowestOnly();
    });
    venueOpenBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      openVenueWindow();
    });
    menuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleVenueChrome();
    });

    stage.addEventListener('click', () => {
      if (!nextBtn.disabled) advance();
    });

    // Reveal chrome when pointer nears bottom/right edge of the slide wrapper
    stageWrap?.addEventListener('mousemove', (e) => {
      if (!open) return;
      const rect = stageWrap.getBoundingClientRect();
      const nearRight = e.clientX > rect.right - 96;
      const nearBottom = e.clientY > rect.bottom - 96;
      if (nearRight || nearBottom) showChrome(3000);
    });

    document.addEventListener('keydown', onKey);
    const onFsChange = () => {
      if (!open) return;
      const fs = !!getFullscreenElement();
      root.classList.toggle('is-fullscreen', fs);
      if (fullBtn) fullBtn.textContent = fs ? '全画面終了' : '全画面';
      if (fs) {
        hideChromeSoon(0);
        setStatus('全画面表示中（Esc または「全画面終了」／進行は維持）');
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
  }

  initDom();

  return {
    open: openAwards,
    close: closeAwards,
    openVenueWindow,
    isLiveLocked: () => liveLocked,
    getMode: () => runMode,
    freezeAwardsSnapshot,
    buildAwardsSequence,
    /** @internal test helpers */
    _state: () => ({
      index,
      step,
      animating,
      sequence,
      usingTestData,
      snapshot,
      soloAnon,
      runMode,
      liveLocked
    })
  };
}

export { freezeAwardsSnapshot, buildSampleEntries };
