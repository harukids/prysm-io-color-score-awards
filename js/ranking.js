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
