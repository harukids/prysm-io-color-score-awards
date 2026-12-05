import { parseVoiceText, validateEntry } from '../parse.js';
import {
  bandIndex,
  withRanks,
  fifthBoundaryTie,
  lowestBoundaryTie,
  bestBoundaryTie,
  bestWorstOverlap,
  colorCounts,
  isPlatinum,
  GLOBAL_PCT,
  freezeAwardsSnapshot,
  preflightAwards,
  lampCountForScore,
  buildSampleEntries
} from '../ranking.js';
import {
  buildAwardsSequence,
  anonVisibleScoreCount,
  worstRanksFromLowest3,
  WORST_STEP,
  worstLineupStep
} from '../awards.js';
import {
  MAX_BEST_COUNT,
  MAX_WORST_COUNT,
  TEXT_TEMPLATES,
  applyTextTemplate,
  bestRevealOrder,
  clampBestCount,
  clampWorstCount,
  createCustomSlide,
  defaultPresentationConfig,
  enabledPlayableSlides,
  normalizePresentationConfig,
  worstRevealOrder
} from '../presentation-config.js';
import { validatePresentationStart } from '../presentation-validate.js';
import { OPENING_LED_LAYOUT, ENDING_LED_LAYOUT } from '../opening-ending-leds.js';
import {
  buildDistributionPayload,
  buildFinalPayload,
  buildOverviewPayload,
  buildWinnersPayload,
  visibleFieldCount
} from '../presentation-stats.js';
import { buildVenueSafeState } from '../venue-channel.js';
import {
  applyPresetConfig,
  listBuiltinPresets,
  presetMeasurementEvent,
  presetSimpleAwards,
  presetStandardContest
} from '../presentation-presets.js';
import { collectImageIdsFromConfig, configForPreset } from '../presentation-storage.js';
import { isAllowedImageType } from '../media-store.js';

// Minimal localStorage for preset list helpers under Node
if (typeof globalThis.localStorage === 'undefined') {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
}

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
assert(bestBoundaryTie(tie5, 5), 'bestBoundaryTie alias');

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
assert(lowestBoundaryTie(lowTie, 3), 'lowest-3 boundary tie');

assert(lampCountForScore(150) === 3 && lampCountForScore(1000) === 18, 'lamp counts');
assert(MAX_WORST_COUNT === 3 && MAX_BEST_COUNT === 5, 'centralized max counts');
assert(clampWorstCount(99) === 3 && clampBestCount(0) === 1, 'clamp counts');

const sample = buildSampleEntries(30);
const snap = freezeAwardsSnapshot(sample);
assert(snap.topCeremony.length === 5 && snap.topCeremony[0].rank === 5, 'ceremony order 5th first');
assert(snap.topCeremony[4].rank === 1, 'ceremony ends with 1st');
assert(snap.lowest3Scores.length === 3, 'lowest3 scores frozen');
assert(!('name' in snap.lowest3[0]), 'lowest3 snapshot has no name field');
assert(snap.worstByLabel[1] === snap.lowest3Scores[2], 'worstByLabel 1 = lowest');
assert(snap.worstByLabel[3] === snap.lowest3Scores[0], 'worstByLabel 3 = 3rd-lowest');

assert(
  JSON.stringify(worstRevealOrder(3, 'countdown')) === JSON.stringify([3, 2, 1]),
  'worst CD order 3→2→1'
);
assert(
  JSON.stringify(worstRevealOrder(3, 'countup')) === JSON.stringify([1, 2, 3]),
  'worst CU order 1→2→3'
);
assert(
  JSON.stringify(bestRevealOrder(5, 'countdown')) === JSON.stringify([5, 4, 3, 2, 1]),
  'best CD order'
);
assert(
  JSON.stringify(bestRevealOrder(5, 'countup')) === JSON.stringify([1, 2, 3, 4, 5]),
  'best CU order'
);

const seq = buildAwardsSequence(snap, { includeLowestFirst: true });
assert(seq[0].kind === 'anon' && !('name' in seq[0]), 'anon module has no name');
assert(seq[0].revealOrder[0] === 3 && seq[0].scoresByWorst[1] === snap.worstByLabel[1], 'anon CD + scoresByWorst');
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
assert(worstLineupStep(2) === 3 && worstLineupStep(1) === 2, 'lineup step scales with count');

const seqCu = buildAwardsSequence(snap, {
  includeLowestFirst: false,
  bestCount: 3,
  bestOrder: 'countup'
});
assert(seqCu[0].rank === 1 && seqCu[2].rank === 3 && seqCu.length === 3, 'best countup top3');

const cfg = defaultPresentationConfig();
const playable = enabledPlayableSlides(cfg);
assert(
  playable.map((s) => s.type).join(',') ===
    'opening,overview,worst,best,winners,distribution,finalResults,ending',
  'default playable phase1+2 slides'
);

const deckSeq = buildAwardsSequence(snap, { deck: playable });
assert(deckSeq[0].kind === 'opening', 'deck starts with opening');
assert(deckSeq[1].kind === 'overview', 'deck has overview');
assert(deckSeq.some((x) => x.kind === 'anon'), 'deck includes worst');
assert(deckSeq.filter((x) => x.kind === 'top').length === 5, 'deck includes best5');
assert(deckSeq.some((x) => x.kind === 'winners'), 'deck includes winners');
assert(deckSeq.some((x) => x.kind === 'distribution'), 'deck includes distribution');
assert(deckSeq.some((x) => x.kind === 'final'), 'deck includes final');
assert(deckSeq[deckSeq.length - 1].kind === 'ending', 'deck ends with ending');
assert(!deckSeq.some((x) => x.kind === 'anon' && 'name' in x), 'deck anon never has name');

const ov = buildOverviewPayload(sample, { showCount: true, showAvg: true, showMedian: true });
assert(ov.fields.length === 3 && ov.values.max == null, 'overview has no max spoiler field');
assert(!('min' in ov.values) || ov.values.min == null, 'overview values omit min');
assert(visibleFieldCount(0, 3, 'staged') === 0 && visibleFieldCount(2, 3, 'staged') === 2, 'staged visibility');
assert(visibleFieldCount(0, 3, 'all') === 3, 'all visibility');

const dist = buildDistributionPayload(sample, {});
assert(dist.bands.length === 6 && dist.platinum === dist.purplePlatinum, 'platinum ⊆ purple');
assert(dist.bands.reduce((a, b) => a + b.count, 0) === sample.length, 'band counts sum to total');

const fin = buildFinalPayload(sample, {});
assert(fin.fields.map((f) => f.key).join(',') === 'max,min,platinum', 'final default fields');

const win = buildWinnersPayload(snap, 5, {});
assert(win.people.length === 5 && win.people[0].name, 'winners linked to best');

const venueWorst = buildVenueSafeState({
  item: { kind: 'anon', count: 3, revealOrder: [3, 2, 1], scoresByWorst: { 1: 42, 2: 70, 3: 95 } },
  step: 1,
  soloAnon: null
});
assert(venueWorst.type === 'worst' && venueWorst.score === 95 && !('name' in venueWorst), 'venue worst has no name');

const venueBestHidden = buildVenueSafeState({
  item: { kind: 'top', rank: 1, name: '秘密', score: 1120, platinum: true },
  step: 1,
  soloAnon: null
});
assert(venueBestHidden.showEmblem && !venueBestHidden.showName && venueBestHidden.name == null, 'venue hides unrevealed name');

const winnersBefore = normalizePresentationConfig({
  slides: [
    { type: 'winners', enabled: true, settings: {} },
    { type: 'best', enabled: true, settings: { count: 5 } },
    { type: 'ending', enabled: true, settings: {} }
  ]
});
const spoil = validatePresentationStart(sample, winnersBefore, { mode: 'live' });
assert(spoil.warnings.some((w) => /ネタバレ/.test(w)), 'warn winners before best');

const builtins = listBuiltinPresets();
assert(builtins.length === 3, 'three builtin presets');
assert(presetStandardContest().name === 'STANDARD CONTEST', 'standard contest name');
const measureTypes = enabledPlayableSlides(presetMeasurementEvent().config).map((s) => s.type);
assert(!measureTypes.includes('worst') && !measureTypes.includes('best'), 'measurement event has no awards');
const simpleTypes = enabledPlayableSlides(presetSimpleAwards().config).map((s) => s.type);
assert(simpleTypes.join(',') === 'opening,best,winners,ending', 'simple awards deck');
const applied = applyPresetConfig(presetSimpleAwards());
assert(enabledPlayableSlides(applied)[1].type === 'best', 'applyPresetConfig works');

const customImg = createCustomSlide('customImage');
const customTxt = createCustomSlide('customText');
assert(customImg.type === 'customImage' && customTxt.type === 'customText', 'create custom slides');
const withCustom = normalizePresentationConfig({
  slides: [...defaultPresentationConfig().slides, customImg, { ...customTxt, settings: { title: 'Hello', subTitle: '', body: '' } }]
});
assert(enabledPlayableSlides(withCustom).some((s) => s.type === 'customText'), 'custom text playable');
assert(Object.keys(TEXT_TEMPLATES).length >= 3, 'text templates');
assert(applyTextTemplate('thankYou').title === 'Thank you', 'apply thankYou template');

const missingImgCfg = normalizePresentationConfig({
  slides: [{ type: 'customImage', enabled: true, settings: { imageId: '' } }, { type: 'ending', enabled: true, settings: {} }]
});
const missLive = validatePresentationStart(sample, missingImgCfg, { mode: 'live' });
assert(!missLive.ok && missLive.blockers.some((b) => /画像未設定/.test(b)), 'LIVE blocks missing custom image');

customImg.settings.imageId = 'img_test';
assert(collectImageIdsFromConfig({ slides: [customImg] }).includes('img_test'), 'collect image ids');
const presetSafe = configForPreset({
  slides: [{ type: 'customText', enabled: true, settings: { title: 'X', secretPeople: 'no' }, name: 'leak' }]
});
assert(!('name' in (presetSafe.slides[0] || {})), 'preset config keeps slide schema only');
assert(isAllowedImageType('image/png') && !isAllowedImageType('image/gif'), 'image mime allowlist');

const venueImg = buildVenueSafeState({
  item: { kind: 'customImage', imageId: 'img_x', settings: { label: 'poster' } },
  step: 0,
  soloAnon: null
});
assert(venueImg.type === 'customImage' && venueImg.imageId === 'img_x', 'venue custom image state');

const deckCustom = buildAwardsSequence(snap, {
  deck: enabledPlayableSlides(
    normalizePresentationConfig({
      slides: [
        { type: 'opening', enabled: true, settings: {} },
        { type: 'customText', enabled: true, settings: { title: 'Break', subTitle: '', body: 'Wait' } },
        { type: 'ending', enabled: true, settings: {} }
      ]
    })
  )
});
assert(deckCustom.some((x) => x.kind === 'customText' && x.settings.title === 'Break'), 'deck includes custom text');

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
assert(pfTie.ok && pfTie.warnings.some((w) => /BEST|5位/.test(w)), 'preflight warns boundary tie');

const tiny = buildSampleEntries(4);
const liveBlock = validatePresentationStart(tiny, cfg, { mode: 'live' });
assert(!liveBlock.ok, 'LIVE blocks when too few people for best+worst');

const demoSoft = validatePresentationStart(tiny, cfg, { mode: 'demo' });
assert(demoSoft.ok || demoSoft.warnings.length, 'DEMO softens count issues');

const overlapEntries = withRanks(buildSampleEntries(6));
const overlap = bestWorstOverlap(overlapEntries, { topCount: 5, lowCount: 3 });
assert(overlap.length > 0, 'detect best/worst overlap on small set');

const liveOverlap = validatePresentationStart(buildSampleEntries(6), cfg, { mode: 'live' });
assert(!liveOverlap.ok && liveOverlap.blockers.some((b) => /重な/.test(b) || /同じ人/.test(b) || /少なくとも/.test(b)), 'LIVE blocks overlap or count');

const norm = normalizePresentationConfig({
  slides: [{ type: 'worst', enabled: true, settings: { count: 99, order: 'nope' } }]
});
assert(norm.slides[0].settings.count === 3 && norm.slides[0].settings.order === 'countdown', 'normalize clamps worst');

const counts = colorCounts([
  { score: 100 },
  { score: 1100 },
  { score: 800 }
]);
assert(counts.counts[0] === 1 && counts.counts[5] === 2 && counts.platinum === 1, 'counts + platinum in purple');

assert(OPENING_LED_LAYOUT.count === 18 && ENDING_LED_LAYOUT.count === 18, 'OE LED count 18');
assert(OPENING_LED_LAYOUT.leds[0].rgb[0] > OPENING_LED_LAYOUT.leds[0].rgb[2], 'opening LED0 is red-side');
assert(OPENING_LED_LAYOUT.leds[17].rgb[2] >= OPENING_LED_LAYOUT.leds[17].rgb[0] * 0.9, 'opening LED17 is purple-side');
assert(
  Math.abs(OPENING_LED_LAYOUT.center_pct[0] - 66) < 5,
  'opening LED center independent of BEST frontal gauge'
);
assert(defaultPresentationConfig().slides[0].settings.date.includes('2026'), 'opening default date');

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nAll unit tests passed');
