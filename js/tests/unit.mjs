import { parseVoiceText, validateEntry } from '../parse.js';
import {
  bandIndex,
  withRanks,
  fifthBoundaryTie,
  colorCounts,
  isPlatinum,
  GLOBAL_PCT
} from '../ranking.js';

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
