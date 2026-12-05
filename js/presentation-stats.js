/**
 * Phase 2 slide payloads — overview / distribution / final / winners.
 * Uses shared ranking color helpers; platinum counts inside purple (no double count).
 */
import {
  COLOR_EN,
  COLOR_HEX,
  COLOR_LABELS,
  bandIndex,
  colorCounts,
  isPlatinum,
  stats,
  topN,
  withRanks
} from './ranking.js';
import { clampBestCount, normalizeRevealMode } from './presentation-config.js';

export function overviewFieldsFromSettings(settings = {}) {
  const s = settings;
  const fields = [];
  if (s.showCount !== false) fields.push({ key: 'count', label: '測定人数' });
  if (s.showAvg !== false) fields.push({ key: 'avg', label: '平均' });
  if (s.showMedian !== false) fields.push({ key: 'median', label: '中央値' });
  return fields;
}

/** Safe overview numbers only — never min/max/platinum/names. */
export function buildOverviewPayload(entries, settings = {}) {
  const st = stats(entries || []);
  const fields = overviewFieldsFromSettings(settings);
  const values = {
    count: st.count,
    avg: st.avg == null ? null : Math.round(st.avg),
    median: st.median == null ? null : Math.round(st.median)
  };
  return {
    fields,
    values,
    revealMode: normalizeRevealMode(settings.revealMode, 'staged')
  };
}

export function finalFieldsFromSettings(settings = {}) {
  const s = {
    showCount: false,
    showAvg: false,
    showMedian: false,
    showMax: true,
    showMin: true,
    showRange: false,
    showPlatinum: true,
    showPct: false,
    ...settings
  };
  const fields = [];
  if (s.showCount) fields.push({ key: 'count', label: '測定人数' });
  if (s.showAvg) fields.push({ key: 'avg', label: '平均' });
  if (s.showMedian) fields.push({ key: 'median', label: '中央値' });
  if (s.showMax) fields.push({ key: 'max', label: '最高' });
  if (s.showMin) fields.push({ key: 'min', label: '最低' });
  if (s.showRange) fields.push({ key: 'range', label: '差' });
  if (s.showPlatinum) fields.push({ key: 'platinum', label: 'プラチナ人数' });
  if (s.showPct) fields.push({ key: 'pct', label: 'カラー割合' });
  return fields;
}

export function buildFinalPayload(entries, settings = {}) {
  const list = entries || [];
  const st = stats(list);
  const { counts, platinum, total } = colorCounts(list);
  const fields = finalFieldsFromSettings(settings);
  const values = {
    count: st.count,
    avg: st.avg == null ? null : Math.round(st.avg),
    median: st.median == null ? null : Math.round(st.median),
    max: st.max,
    min: st.min,
    range: st.max != null && st.min != null ? st.max - st.min : null,
    platinum,
    pct: total
      ? COLOR_LABELS.map((label, i) => ({
          label,
          en: COLOR_EN[i],
          hex: COLOR_HEX[i],
          pct: Math.round((counts[i] / total) * 1000) / 10
        }))
      : []
  };
  return {
    fields,
    values,
    revealMode: normalizeRevealMode(settings.revealMode, 'staged')
  };
}

export function buildDistributionPayload(entries, settings = {}) {
  const list = entries || [];
  const { counts, platinum, total } = colorCounts(list);
  const bands = COLOR_LABELS.map((label, i) => ({
    index: i,
    label,
    en: COLOR_EN[i],
    hex: COLOR_HEX[i],
    count: counts[i],
    pct: total ? Math.round((counts[i] / total) * 1000) / 10 : 0
  }));
  // Verify platinum ⊆ purple (band 5)
  let purplePlatinum = 0;
  for (const x of list) {
    if (isPlatinum(x.score) && bandIndex(x.score) === 5) purplePlatinum += 1;
  }
  return {
    bands,
    platinum,
    purplePlatinum,
    total,
    showCounts: settings.showCounts !== false,
    showPct: settings.showPct !== false,
    showChart: settings.showChart !== false,
    showPlatinum: settings.showPlatinum !== false,
    noteRounding: settings.noteRounding !== false,
    revealMode: normalizeRevealMode(settings.revealMode, 'staged')
  };
}

/**
 * Winners list linked to BEST count from deck.
 * @param {object} snapshot freezeAwardsSnapshot result
 * @param {number} bestCount
 */
export function buildWinnersPayload(snapshot, bestCount = 5, settings = {}) {
  const n = clampBestCount(bestCount);
  const ranked = snapshot?.ranked || withRanks([]);
  const people = topN(ranked, n).map((x) => ({
    id: x.id,
    rank: x.rank,
    name: x.name,
    score: x.score,
    platinum: !!x.platinum
  }));
  return {
    people,
    count: n,
    showPlatinum: settings.showPlatinum !== false,
    revealMode: normalizeRevealMode(settings.revealMode, 'all'),
    empty: people.length === 0
  };
}

/** Max reveal step for a stats-like slide (0 = header only). */
export function stagedMaxStep(fieldCount, revealMode) {
  if (normalizeRevealMode(revealMode, 'staged') === 'all') return 0;
  return Math.max(0, fieldCount);
}

/** How many fields visible at step (accumulated). */
export function visibleFieldCount(step, fieldCount, revealMode) {
  if (normalizeRevealMode(revealMode, 'staged') === 'all') return fieldCount;
  if (step <= 0) return 0;
  return Math.min(fieldCount, step);
}
