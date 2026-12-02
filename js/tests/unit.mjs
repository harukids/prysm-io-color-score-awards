import { parseVoiceText, validateEntry } from '../parse.js';
import {
  bandIndex,
  withRanks,
  fifthBoundaryTie,
  lowestBoundaryTie,
  colorCounts,
  isPlatinum,
  GLOBAL_PCT,
  freezeAwardsSnapshot,
  preflightAwards,
  lampCountForScore,
  buildSampleEntries
} from '../ranking.js';
import { buildAwardsSequence, anonVisibleScoreCount, worstRanksFromLowest3, WORST_STEP } from '../awards.js';

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL:', msg);
  } else {
    console.log('ok:', msg);
  }
}

assert(parseVoiceText('田中花子、840').ok && parseVoiceText('田中花子、840').score === 840, 'parse comma');
assert(parseVoiceText('山田 1,100点').score === 1100, 'parse comma thousand');
assert(parseVoiceText('840、佐藤').score === 840, 'parse score-first');
assert(!parseVoiceText('こんにちは').ok, 'reject garbage');
assert(validateEntry('A', 1200).ok, 'max score');
assert(!validateEntry('A', 1201).ok, 'over max');
assert(!validateEntry('A', 10.5).ok, 'reject float');
assert(bandIndex(199) === 0 && bandIndex(200) === 1 && bandIndex(750) === 5, 'bands');
assert(isPlatinum(1000) && !isPlatinum(999), 'platinum');
assert(GLOBAL_PCT.reduce((a, b) => a + b, 0) === 100, 'global pct sum');

const ranked = withRanks([
  { id: '1', name: 'a', score: 900 },
  { id: '2', name: 'b', score: 900 },
  { id: '3', name: 'c', score: 800 }
]);
assert(ranked[0].rank === 1 && ranked[1].rank === 1 && ranked[2].rank === 3, 'tie ranks');

const tie5 = withRanks(
  Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    name: `n${i}`,
    score: i < 4 ? 900 - i : 500
  }))
);
assert(fifthBoundaryTie(tie5), '5th boundary tie');

const lowTie = withRanks([
  { id: '1', name: 'a', score: 900 },
  { id: '2', name: 'b', score: 800 },
  { id: '3', name: 'c', score: 700 },
  { id: '4', name: 'd', score: 600 },
  { id: '5', name: 'e', score: 100 },
  { id: '6', name: 'f', score: 100 },
  { id: '7', name: 'g', score: 80 },
  { id: '8', name: 'h', score: 50 }
]);
// 3rd-lowest (100) ties with 4th-lowest (100) → boundary ambiguous
assert(lowestBoundaryTie(lowTie, 3), 'lowest-3 boundary tie');

assert(lampCountForScore(150) === 3 && lampCountForScore(1000) === 18, 'lamp counts');

const sample = buildSampleEntries(30);
const snap = freezeAwardsSnapshot(sample);
assert(snap.topCeremony.length === 5 && snap.topCeremony[0].rank === 5, 'ceremony order 5th first');
assert(snap.topCeremony[4].rank === 1, 'ceremony ends with 1st');
assert(snap.lowest3Scores.length === 3, 'lowest3 scores frozen');
assert(!('name' in snap.lowest3[0]), 'lowest3 snapshot has no name field');

const seq = buildAwardsSequence(snap, { includeLowestFirst: true });
assert(seq[0].kind === 'anon' && !('name' in seq[0]), 'anon module has no name');
assert(seq[1].rank === 5 && seq[5].rank === 1, 'sequence 5→1 after anon');
assert(
  anonVisibleScoreCount(0) === 0 &&
    anonVisibleScoreCount(1) === 1 &&
    anonVisibleScoreCount(4) === 3,
  'worst step visibility helpers'
);
assert(
  snap.lowest3Scores[0] >= snap.lowest3Scores[1] && snap.lowest3Scores[1] >= snap.lowest3Scores[2],
  'lowest3Scores ordered 3rd-lowest → lowest'
);
const wr = worstRanksFromLowest3([95, 70, 42]);
assert(wr[1] === 42 && wr[2] === 70 && wr[3] === 95, 'WORST 1 = lowest score');
assert(WORST_STEP.SOLO_1 === 1 && WORST_STEP.LINEUP === 4, 'WORST_STEP editable constants');

const pfEmpty = preflightAwards([]);
assert(!pfEmpty.ok && pfEmpty.blockers.length, 'preflight empty');

const pfOk = preflightAwards(sample);
assert(pfOk.ok, 'preflight sample ok');

const pfTie = preflightAwards(
  Array.from({ length: 8 }, (_, i) => ({
    id: String(i),
    name: `n${i}`,
    score: i < 4 ? 900 - i : 500
  }))
);
assert(pfTie.ok && pfTie.warnings.some((w) => w.includes('5位')), 'preflight warns 5th tie');

const counts = colorCounts([
  { score: 100 },
  { score: 1100 },
  { score: 800 }
]);
assert(counts.counts[0] === 1 && counts.counts[5] === 2 && counts.platinum === 1, 'counts + platinum in purple');

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nAll unit tests passed');
