/**
 * Presentation start validation (Phase 1+2).
 * Ties / BEST↔WORST overlap: blockers for LIVE; DEMO may warn.
 */
import { preflightAwards } from './ranking.js';
import {
  MAX_BEST_COUNT,
  MAX_WORST_COUNT,
  clampBestCount,
  clampWorstCount,
  enabledPlayableSlides,
  normalizePresentationConfig
} from './presentation-config.js';

/**
 * @param {object[]} entries
 * @param {object} config presentation config
 * @param {{ mode?: 'demo'|'live'|'rehearsal' }} [opts]
 */
export function validatePresentationStart(entries, config, { mode = 'live' } = {}) {
  const cfg = normalizePresentationConfig(config);
  const playable = enabledPlayableSlides(cfg);
  const blockers = [];
  const warnings = [];

  if (!playable.length) {
    blockers.push('有効な発表スライドがありません。構成ビルダーで少なくとも1つ有効にしてください。');
    return { ok: false, blockers, warnings, playable };
  }

  const worstSlide = playable.find((s) => s.type === 'worst');
  const bestSlide = playable.find((s) => s.type === 'best');
  const winnersSlide = playable.find((s) => s.type === 'winners');
  const overviewSlide = playable.find((s) => s.type === 'overview');
  const distSlide = playable.find((s) => s.type === 'distribution');
  const finalSlide = playable.find((s) => s.type === 'finalResults');

  const requireWorst = !!worstSlide;
  const requireBest = !!bestSlide;
  const needsData = !!(
    requireWorst ||
    requireBest ||
    winnersSlide ||
    overviewSlide ||
    distSlide ||
    finalSlide
  );
  const minForLow = worstSlide ? clampWorstCount(worstSlide.settings?.count) : 0;
  const minForTop = bestSlide
    ? clampBestCount(bestSlide.settings?.count)
    : winnersSlide
      ? MAX_BEST_COUNT
      : 0;

  const types = playable.map((s) => s.type);
  if (types.includes('ending') && types.indexOf('ending') !== types.length - 1) {
    warnings.push('ENDING が最後ではありません。意図どおりか確認してください。');
  }
  if (types.includes('opening') && types.indexOf('opening') !== 0) {
    warnings.push('OPENING が先頭ではありません。意図どおりか確認してください。');
  }

  // WINNERS before BEST = spoiler warning (allowed intentionally)
  if (winnersSlide && bestSlide) {
    const wi = types.indexOf('winners');
    const bi = types.indexOf('best');
    if (wi >= 0 && bi >= 0 && wi < bi) {
      warnings.push('WINNERS が BEST より前にあります（ネタバレの可能性）。意図的ならこのまま開始できます。');
    }
  }
  if (winnersSlide && !bestSlide) {
    warnings.push('WINNERS がありますが BEST が無効です。受賞者一覧は空、または管理画面で BEST を有効にしてください。');
  }

  const missingImages = playable.filter(
    (s) => s.type === 'customImage' && !String(s.settings?.imageId || '').trim()
  );
  if (missingImages.length) {
    const msg = `画像未設定の CUSTOM IMAGE が ${missingImages.length} 枚あります。`;
    if (mode === 'live') blockers.push(msg);
    else warnings.push(msg);
  }

  if (finalSlide && overviewSlide) {
    const fi = types.indexOf('finalResults');
    const oi = types.indexOf('overview');
    if (fi >= 0 && oi >= 0 && fi < oi) {
      warnings.push('FINAL RESULTS が OVERVIEW より前です。配置は意図どおりか確認してください。');
    }
  }

  if (!needsData) {
    return {
      ok: blockers.length === 0,
      blockers,
      warnings,
      playable,
      minForTop,
      minForLow,
      requireBest,
      requireWorst
    };
  }

  // Winners alone still needs people for a useful list
  const strict = mode === 'live';
  const pf = preflightAwards(entries, {
    minForTop: minForTop || (winnersSlide ? MAX_BEST_COUNT : MAX_BEST_COUNT),
    minForLow: minForLow || MAX_WORST_COUNT,
    requireBest: requireBest || !!winnersSlide,
    requireWorst,
    strictTies: strict,
    blockOverlap: strict && (requireBest || !!winnersSlide) && requireWorst
  });

  // Soften: overview/distribution/final alone only need non-empty data
  if (!requireBest && !requireWorst && !winnersSlide && (overviewSlide || distSlide || finalSlide)) {
    if (!Array.isArray(entries) || entries.length === 0) {
      blockers.push('測定データがありません。');
    }
  } else {
    blockers.push(...pf.blockers);
    warnings.push(...pf.warnings);
  }

  if (mode === 'demo' && blockers.length && entries.length > 0) {
    const hard = [];
    const soft = [];
    for (const b of blockers) {
      if (/測定データ|氏名が空|不正なスコア/.test(b)) hard.push(b);
      else soft.push(b);
    }
    blockers.length = 0;
    blockers.push(...hard);
    warnings.push(...soft);
  }

  // REHEARSAL uses same blockers as LIVE for safety
  if (mode === 'rehearsal' && blockers.length && entries.length > 0) {
    /* keep blockers */
  }

  return {
    ok: blockers.length === 0,
    blockers,
    warnings,
    playable,
    minForTop,
    minForLow,
    requireBest,
    requireWorst
  };
}
