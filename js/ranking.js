/** Color bands, ranks, stats — measurement rules locked for the event. */

export const COLOR_HEX = ['#FF5145', '#FFA238', '#F4E64C', '#49DB90', '#38A5FF', '#A675FF'];
export const COLOR_LABELS = ['レッド', 'オレンジ', 'イエロー', 'グリーン', 'ブルー', 'パープル'];
export const COLOR_EN = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'];
/** Global distribution % from Jan–Apr 2026 global scan data (1.8M, algorithm 2.0). */
export const GLOBAL_PCT = [12, 16, 19, 25, 19, 9];
export const BAND_MAX = [199, 299, 399, 549, 749, 1200];
export const BAND_MIN = [0, 200, 300, 400, 550, 750];
export const PLATINUM_MIN = 1000;

export function bandIndex(score) {
  if (score < 200) return 0;
  if (score < 300) return 1;
  if (score < 400) return 2;
  if (score < 550) return 3;
  if (score < 750) return 4;
  return 5;
}

export function isPlatinum(score) {
  return score >= PLATINUM_MIN && score <= 1200;
}

export function sortedByScore(entries) {
  return [...entries].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ja'));
}

/** Competition ranking: ties share the same rank (1,2,2,4…). */
export function withRanks(entries) {
  const a = sortedByScore(entries);
  return a.map((x, i) => {
    const rank = a.findIndex((y) => y.score === x.score) + 1;
    return { ...x, rank, band: bandIndex(x.score), platinum: isPlatinum(x.score) };
  });
}

export function topN(ranked, n = 5) {
  return ranked.filter((x) => x.rank <= n);
}

export function lowestN(ranked, n = 3) {
  if (ranked.length === 0) return [];
  return ranked.slice(-n);
}

export function fifthBoundaryTie(ranked) {
  if (ranked.length < 6) return false;
  const fifthScore = ranked[4]?.score;
  const sixthScore = ranked[5]?.score;
  return fifthScore === sixthScore;
}

/** True when the 3rd-lowest score ties with the next higher person (4th-lowest). */
export function lowestBoundaryTie(ranked, n = 3) {
  if (ranked.length <= n) return false;
  const boundaryScore = ranked[ranked.length - n]?.score;
  const aboveScore = ranked[ranked.length - n - 1]?.score;
  return boundaryScore === aboveScore;
}

/** LED lamp count for a score (matches reference/PRYSM_Awards_v2.html). */
export function lampCountForScore(score) {
  if (score < 200) return 3;
  if (score < 300) return 6;
  if (score < 400) return 9;
  if (score < 550) return 12;
  if (score < 750) return 15;
  return 18;
}

/**
 * True when best boundary has a tie (Nth and N+1th share score).
 * For topCount=5 this equals fifthBoundaryTie.
 */
export function bestBoundaryTie(ranked, topCount = 5) {
  if (ranked.length <= topCount) return false;
  const boundaryScore = ranked[topCount - 1]?.score;
  const nextScore = ranked[topCount]?.score;
  return boundaryScore === nextScore;
}

/**
 * Ids that appear in both BEST topN and WORST lowestN (overlap).
 * Uses ids when present; falls back to score+name.
 */
export function bestWorstOverlap(ranked, { topCount = 5, lowCount = 3 } = {}) {
  if (!ranked.length) return [];
  const top = topN(ranked, topCount);
  const low = lowestN(ranked, lowCount);
  const topKeys = new Set(top.map((x) => x.id || `${x.name}|${x.score}`));
  return low.filter((x) => topKeys.has(x.id || `${x.name}|${x.score}`));
}

/**
 * Freeze TOP + lowest for awards. Does not mutate live entries.
 * topCeremony default order: nth → … → 1st (countdown). Caller may re-order.
 * lowestNScores: [Nth-lowest … lowest] (highest-among-lows first).
 * worstByLabel: { 1: lowest score, 2: next, … } — WORST 1 = lowest score.
 */
export function freezeAwardsSnapshot(entries, { topCount = 5, lowCount = 3 } = {}) {
  const ranked = withRanks(entries);
  const top = topN(ranked, topCount);
  const low = lowestN(ranked, lowCount);
  const topCeremony = [...top].sort((a, b) => b.rank - a.rank || a.score - b.score);
  const lowestNScores = low.map((x) => x.score);
  /** @type {Record<number, number>} */
  const worstByLabel = {};
  // ranked is high→low, so lowestN = slice(-n) is [Nth-lowest, …, lowest].
  // WORST 1 = absolute lowest = low[last]; WORST k = low[length-k].
  for (let label = 1; label <= lowCount; label += 1) {
    const idx = low.length - label;
    if (idx >= 0 && low[idx]) worstByLabel[label] = low[idx].score;
  }
  return {
    frozenAt: Date.now(),
    topCount,
    lowCount,
    ranked,
    top5: top.map((x) => ({ id: x.id, name: x.name, score: x.score, rank: x.rank, platinum: x.platinum })),
    topCeremony: topCeremony.map((x) => ({
      id: x.id,
      name: x.name,
      score: x.score,
      rank: x.rank,
      platinum: x.platinum
    })),
    lowest3: low.map((x) => ({ id: x.id, score: x.score, rank: x.rank })),
    lowest3Scores: lowestNScores,
    worstByLabel
  };
}

/**
 * Preflight before awards start. Blockers need operator action; warnings need confirm.
 * Does not auto-break ties.
 * @param {object} [opts]
 * @param {number} [opts.minForTop]
 * @param {number} [opts.minForLow]
 * @param {boolean} [opts.requireBest]
 * @param {boolean} [opts.requireWorst]
 * @param {boolean} [opts.strictTies] when true, boundary ties are blockers (LIVE)
 * @param {boolean} [opts.blockOverlap] when true, BEST/WORST person overlap is a blocker
 */
export function preflightAwards(
  entries,
  {
    minForTop = 5,
    minForLow = 3,
    requireBest = true,
    requireWorst = false,
    strictTies = false,
    blockOverlap = false
  } = {}
) {
  const blockers = [];
  const warnings = [];

  if (!Array.isArray(entries) || entries.length === 0) {
    blockers.push('測定データがありません。');
    return { ok: false, blockers, warnings };
  }

  const emptyNames = entries.filter((x) => !x?.name || !String(x.name).trim());
  if (emptyNames.length) blockers.push(`氏名が空の記録が ${emptyNames.length} 件あります。`);

  const badScores = entries.filter(
    (x) => !Number.isInteger(x?.score) || x.score < 0 || x.score > 1200
  );
  if (badScores.length) blockers.push(`不正なスコアが ${badScores.length} 件あります。`);

  const nameMap = new Map();
  for (const x of entries) {
    const key = String(x.name || '').trim();
    if (!key) continue;
    nameMap.set(key, (nameMap.get(key) || 0) + 1);
  }
  const dups = [...nameMap.entries()].filter(([, n]) => n > 1).map(([n]) => n);
  if (dups.length) {
    warnings.push(`同姓同名の可能性があります: ${dups.slice(0, 5).join('、')}${dups.length > 5 ? ' ほか' : ''}`);
  }

  if (requireBest && entries.length < minForTop) {
    blockers.push(`BEST ${minForTop} 発表には少なくとも ${minForTop} 人必要です（現在 ${entries.length} 人）。`);
  }
  if (requireWorst && entries.length < minForLow) {
    blockers.push(`WORST ${minForLow} 発表には少なくとも ${minForLow} 人必要です（現在 ${entries.length} 人）。`);
  }
  if (requireBest && requireWorst && entries.length < minForTop + minForLow) {
    const msg = `人数が少なめです（${entries.length} 人）。WORST ${minForLow} と BEST ${minForTop} が重なる可能性があります。`;
    if (blockOverlap) blockers.push(msg);
    else warnings.push(msg);
  }

  const ranked = withRanks(entries);
  if (requireBest && bestBoundaryTie(ranked, minForTop)) {
    const msg = `BEST ${minForTop} 位の境界が同点です。表彰対象を運営で決めてから開始してください（自動では決めません）。`;
    if (strictTies) blockers.push(msg);
    else warnings.push(msg);
  }
  if (requireWorst && lowestBoundaryTie(ranked, minForLow)) {
    const msg = `WORST ${minForLow} の境界が同点です。匿名発表の対象スコアを運営で確認してください（自動では決めません）。`;
    if (strictTies) blockers.push(msg);
    else warnings.push(msg);
  }

  if (requireBest && requireWorst) {
    const overlap = bestWorstOverlap(ranked, { topCount: minForTop, lowCount: minForLow });
    if (overlap.length) {
      const msg = `BEST と WORST に同じ人が含まれます（${overlap.length} 人）。人数または対象を調整してください。`;
      if (blockOverlap) blockers.push(msg);
      else warnings.push(msg);
    }
  }

  if (requireBest) {
    const top = topN(ranked, minForTop);
    if (top.some((x) => !String(x.name || '').trim())) {
      blockers.push('BEST表彰対象に氏名のない人が含まれています。');
    }
  }

  return { ok: blockers.length === 0, blockers, warnings, ranked };
}

export function colorCounts(entries) {
  const counts = [0, 0, 0, 0, 0, 0];
  let platinum = 0;
  for (const x of entries) {
    counts[bandIndex(x.score)] += 1;
    if (isPlatinum(x.score)) platinum += 1;
  }
  return { counts, platinum, total: entries.length };
}

export function stats(entries) {
  if (!entries.length) {
    return { count: 0, avg: null, min: null, max: null, median: null };
  }
  const scores = entries.map((x) => x.score).sort((a, b) => a - b);
  const sum = scores.reduce((t, s) => t + s, 0);
  const mid = Math.floor(scores.length / 2);
  const median =
    scores.length % 2 ? scores[mid] : (scores[mid - 1] + scores[mid]) / 2;
  return {
    count: scores.length,
    avg: sum / scores.length,
    min: scores[0],
    max: scores[scores.length - 1],
    median
  };
}

/** Deterministic sample set for rehearsal — clearly labeled SAMPLE. */
export function buildSampleEntries(n = 30) {
  const names = [
    '佐藤美咲', '鈴木一郎', '高橋結衣', '田中健', '伊藤さくら',
    '渡辺翔', '山本葵', '中村大輔', '小林花', '加藤陸',
    '吉田奈々', '山田拓也', '佐々木萌', '松本悠', '井上陽菜',
    '木村誠', '林優子', '斎藤涼', '清水香', '山口慧',
    '森本彩', '池田隼', '橋本莉子', '阿部剛', '石川恵',
    '山下翼', '中島琴', '石井航', '前田玲', '藤田奏'
  ];
  const scores = [
    1120, 980, 860, 740, 690, 620, 580, 540, 510, 480,
    450, 420, 400, 380, 360, 340, 320, 300, 280, 260,
    240, 220, 200, 180, 160, 140, 120, 95, 70, 42
  ];
  return Array.from({ length: n }, (_, i) => ({
    id: `sample-${i + 1}`,
    name: names[i] || `サンプル ${i + 1}`,
    score: scores[i] ?? Math.max(40, 1100 - i * 35),
    sample: true
  }));
}
