/**
 * Awards presentation mode — look/timing from reference/PRYSM_Awards_v2.html.
 * Uses a frozen snapshot; never writes ranking storage itself.
 */
import {
  freezeAwardsSnapshot,
  preflightAwards,
  lampCountForScore,
  buildSampleEntries,
  withRanks
} from './ranking.js';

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
<g class="lamp-wrap" data-lamp="1"><rect class="lamp" data-lamp="1" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="807.8073" y="616.1460" transform="rotate(-127.500000 834.8073 626.1460)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="813.7473" y="617.7460" transform="rotate(-127.500000 834.8073 626.1460)"></rect></g>
<g class="lamp-wrap" data-lamp="2"><rect class="lamp" data-lamp="2" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="768.3884" y="547.8704" transform="rotate(-112.500000 795.3884 557.8704)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="774.3284" y="549.4704" transform="rotate(-112.500000 795.3884 557.8704)"></rect></g>
<g class="lamp-wrap" data-lamp="3"><rect class="lamp" data-lamp="3" data-band="red" data-color="#ff2549" height="20.0" rx="10.0" width="54.0" x="747.9837" y="471.7189" transform="rotate(-97.500000 774.9837 481.7189)" style="--lamp:#ff2549"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="753.9237" y="473.3189" transform="rotate(-97.500000 774.9837 481.7189)"></rect></g>
<g class="lamp-wrap" data-lamp="4"><rect class="lamp" data-lamp="4" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="747.9837" y="392.8811" transform="rotate(-82.500000 774.9837 402.8811)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="753.9237" y="394.4811" transform="rotate(-82.500000 774.9837 402.8811)"></rect></g>
<g class="lamp-wrap" data-lamp="5"><rect class="lamp" data-lamp="5" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="768.3884" y="316.7296" transform="rotate(-67.500000 795.3884 326.7296)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="774.3284" y="318.3296" transform="rotate(-67.500000 795.3884 326.7296)"></rect></g>
<g class="lamp-wrap" data-lamp="6"><rect class="lamp" data-lamp="6" data-band="orange" data-color="#ff922c" height="20.0" rx="10.0" width="54.0" x="807.8073" y="248.4540" transform="rotate(-52.500000 834.8073 258.4540)" style="--lamp:#ff922c"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="813.7473" y="250.0540" transform="rotate(-52.500000 834.8073 258.4540)"></rect></g>
<g class="lamp-wrap" data-lamp="7"><rect class="lamp" data-lamp="7" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="863.5540" y="192.7073" transform="rotate(-37.500000 890.5540 202.7073)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="869.4940" y="194.3073" transform="rotate(-37.500000 890.5540 202.7073)"></rect></g>
<g class="lamp-wrap" data-lamp="8"><rect class="lamp" data-lamp="8" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="931.8296" y="153.2884" transform="rotate(-22.500000 958.8296 163.2884)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="937.7696" y="154.8884" transform="rotate(-22.500000 958.8296 163.2884)"></rect></g>
<g class="lamp-wrap" data-lamp="9"><rect class="lamp" data-lamp="9" data-band="yellow" data-color="#eaff35" height="20.0" rx="10.0" width="54.0" x="1007.9811" y="132.8837" transform="rotate(-7.500000 1034.9811 142.8837)" style="--lamp:#eaff35"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1013.9211" y="134.4837" transform="rotate(-7.500000 1034.9811 142.8837)"></rect></g>
<g class="lamp-wrap" data-lamp="10"><rect class="lamp" data-lamp="10" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1086.8189" y="132.8837" transform="rotate(7.500000 1113.8189 142.8837)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1092.7589" y="134.4837" transform="rotate(7.500000 1113.8189 142.8837)"></rect></g>
<g class="lamp-wrap" data-lamp="11"><rect class="lamp" data-lamp="11" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1162.9704" y="153.2884" transform="rotate(22.500000 1189.9704 163.2884)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1168.9104" y="154.8884" transform="rotate(22.500000 1189.9704 163.2884)"></rect></g>
<g class="lamp-wrap" data-lamp="12"><rect class="lamp" data-lamp="12" data-band="green" data-color="#20f77a" height="20.0" rx="10.0" width="54.0" x="1231.2460" y="192.7073" transform="rotate(37.500000 1258.2460 202.7073)" style="--lamp:#20f77a"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1237.1860" y="194.3073" transform="rotate(37.500000 1258.2460 202.7073)"></rect></g>
<g class="lamp-wrap" data-lamp="13"><rect class="lamp" data-lamp="13" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1286.9927" y="248.4540" transform="rotate(52.500000 1313.9927 258.4540)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1292.9327" y="250.0540" transform="rotate(52.500000 1313.9927 258.4540)"></rect></g>
<g class="lamp-wrap" data-lamp="14"><rect class="lamp" data-lamp="14" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1326.4116" y="316.7296" transform="rotate(67.500000 1353.4116 326.7296)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1332.3516" y="318.3296" transform="rotate(67.500000 1353.4116 326.7296)"></rect></g>
<g class="lamp-wrap" data-lamp="15"><rect class="lamp" data-lamp="15" data-band="blue" data-color="#386dff" height="20.0" rx="10.0" width="54.0" x="1346.8163" y="392.8811" transform="rotate(82.500000 1373.8163 402.8811)" style="--lamp:#386dff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1352.7563" y="394.4811" transform="rotate(82.500000 1373.8163 402.8811)"></rect></g>
<g class="lamp-wrap" data-lamp="16"><rect class="lamp" data-lamp="16" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1346.8163" y="471.7189" transform="rotate(97.500000 1373.8163 481.7189)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1352.7563" y="473.3189" transform="rotate(97.500000 1373.8163 481.7189)"></rect></g>
<g class="lamp-wrap" data-lamp="17"><rect class="lamp" data-lamp="17" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1326.4116" y="547.8704" transform="rotate(112.500000 1353.4116 557.8704)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1332.3516" y="549.4704" transform="rotate(112.500000 1353.4116 557.8704)"></rect></g>
<g class="lamp-wrap" data-lamp="18"><rect class="lamp" data-lamp="18" data-band="purple" data-color="#b34bff" height="20.0" rx="10.0" width="54.0" x="1286.9927" y="616.1460" transform="rotate(127.500000 1313.9927 626.1460)" style="--lamp:#b34bff"></rect><rect class="lamp-gloss" height="9.0000" rx="7.0000" width="42.1200" x="1292.9327" y="617.7460" transform="rotate(127.500000 1313.9927 626.1460)"></rect></g>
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
 * Build playable sequence from a frozen snapshot.
 * @param {object} snapshot
 * @param {{ includeLowestFirst?: boolean }} opts
 */
export function buildAwardsSequence(snapshot, { includeLowestFirst = false } = {}) {
  const seq = [];
  if (includeLowestFirst) {
    seq.push({
      kind: 'anon',
      scores: snapshot.lowest3Scores.slice(),
      // names intentionally omitted — never put in DOM/aria
    });
  }
  for (const p of snapshot.topCeremony) {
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

export function createAwardsController({ root, getLiveEntries, isSampleLive }) {
  const q = (sel) => root.querySelector(sel);
  const stage = q('.awards-stage');
  const nextBtn = q('[data-awards-next]');
  const backBtn = q('[data-awards-back]');
  const resetBtn = q('[data-awards-reset]');
  const closeBtn = q('[data-awards-close]');
  const fullBtn = q('[data-awards-full]');
  const venueBtn = q('[data-awards-venue]');
  const anonBtn = q('[data-awards-anon]');
  const statusEl = q('[data-awards-status]');
  const sampleBanner = q('[data-awards-sample]');
  const includeLowCheck = q('[data-awards-include-low]');
  const badge = q('#awardsBadge');
  const scoreBox = q('#awardsScore');
  const valueEl = q('#awardsValue');
  const nameEl = q('#awardsName');
  const platinumEl = q('#awardsPlatinum');
  const anonEl = q('#awardsAnon');
  const anonScoresEl = q('#awardsAnonScores');
  const fx = q('#awardsFx');

  let lamps = [];
  let timers = [];
  let sequence = [];
  let snapshot = null;
  let index = 0;
  let step = 0;
  let animating = false;
  let usingTestData = false;
  let started = false;
  let open = false;

  function setStatus(msg) {
    statusEl.textContent = msg || '';
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
    animating = false;
  }

  function clearVisuals({ keepFinale = false } = {}) {
    clearTimers();
    root.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
    if (!keepFinale) fx.classList.remove('active');
    badge.removeAttribute('src');
    badge.alt = '';
    valueEl.textContent = '';
    nameEl.textContent = '';
    nameEl.style.fontSize = '';
    anonScoresEl.textContent = '';
    // Ensure anonymous panel never carries names
    anonEl.setAttribute('aria-label', '本日の下位3スコア（氏名非公開）');
  }

  function currentItem() {
    return sequence[index] || null;
  }

  function updateChromeLabels() {
    const d = currentItem();
    const atStart = index === 0 && step === 0;
    backBtn.disabled = animating || atStart;

    if (!d) {
      nextBtn.textContent = 'データなし';
      nextBtn.disabled = true;
      return;
    }

    if (d.kind === 'anon') {
      if (step === 0) {
        nextBtn.textContent = '下位3スコアを発表 ▶';
        nextBtn.disabled = animating;
        setStatus('匿名発表前');
      } else if (index < sequence.length - 1) {
        nextBtn.textContent = 'TOP5へ ▶';
        nextBtn.disabled = animating;
        setStatus('下位3スコア表示中（氏名なし）');
      } else {
        nextBtn.textContent = '発表完了';
        nextBtn.disabled = true;
        setStatus('下位3スコア表示中（氏名なし）');
      }
      return;
    }

    if (step === 0) nextBtn.textContent = `① 第${d.rank}位を発表 ▶`;
    else if (step === 1) nextBtn.textContent = '② スコア発表 ▶';
    else if (step === 2) nextBtn.textContent = '③ 受賞者発表 ▶';
    else if (step === 3) {
      nextBtn.textContent = d.rank === 1 ? '④ Grand Finale ▶' : `次の順位へ（第${d.rank - 1}位） ▶`;
    } else {
      nextBtn.textContent = '表彰完了 ✓';
      nextBtn.disabled = true;
      setStatus('Congratulations!');
      return;
    }
    nextBtn.disabled = animating;
    setStatus(`第${d.rank}位 · ステップ ${step}/3${d.rank === 1 && step >= 3 ? '（Finale可）' : ''}`);
  }

  function prepareItem() {
    clearVisuals();
    step = 0;
    updateChromeLabels();
  }

  function showAnonInstant() {
    const d = currentItem();
    if (!d || d.kind !== 'anon') return;
    // Scores only — never names
    anonScoresEl.textContent = d.scores.join('　 /　 ');
    anonEl.classList.add('on');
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
            valueEl.textContent = d.score.toLocaleString('ja-JP');
            scoreBox.classList.add('on');
            if (d.score >= 1000) platinumEl.classList.add('on');
            animating = false;
            step = 2;
            updateChromeLabels();
          }, n * 110 + 100)
        );
        return;
      }
      lamps.slice(0, n).forEach((l) => l.classList.add('on'));
      valueEl.textContent = d.score.toLocaleString('ja-JP');
      scoreBox.classList.add('on');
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
    const d = currentItem();
    if (!d) return;
    started = true;

    // If independent lowest-3 overlay is showing over a TOP item, clear it then continue.
    if (d.kind === 'top' && anonEl.classList.contains('on')) {
      anonEl.classList.remove('on');
      anonScoresEl.textContent = '';
      if (step > 0) showTopAtStep(step, { animateLed: false });
      updateChromeLabels();
      return;
    }

    if (d.kind === 'anon') {
      if (step === 0) {
        showAnonInstant();
        step = 1;
        updateChromeLabels();
      } else if (index < sequence.length - 1) {
        index += 1;
        prepareItem();
      }
      return;
    }

    if (step === 0) {
      showTopAtStep(1);
      step = 1;
      updateChromeLabels();
    } else if (step === 1) {
      showTopAtStep(2, { animateLed: true });
      // step set when animation completes
    } else if (step === 2) {
      showTopAtStep(3);
      step = 3;
      updateChromeLabels();
    } else if (step === 3) {
      if (d.rank !== 1) {
        index += 1;
        prepareItem();
      } else {
        showTopAtStep(4);
        step = 4;
        updateChromeLabels();
      }
    }
  }

  function goBack() {
    if (animating) return;
    const d = currentItem();
    if (!d) return;

    // Independent lowest-3 overlay: one Back only dismisses it (does not rewind TOP step).
    if (d.kind === 'top' && anonEl.classList.contains('on')) {
      anonEl.classList.remove('on');
      anonScoresEl.textContent = '';
      if (step > 0) showTopAtStep(step, { animateLed: false });
      updateChromeLabels();
      return;
    }

    if (step > 0) {
      step -= 1;
      if (d.kind === 'anon') {
        clearVisuals();
        if (step >= 1) showAnonInstant();
      } else {
        // Instant restore without LED re-animation
        if (step === 0) clearVisuals();
        else showTopAtStep(step, { animateLed: false });
      }
      updateChromeLabels();
      return;
    }

    if (index === 0) return;
    index -= 1;
    const prev = currentItem();
    if (prev.kind === 'anon') {
      step = 1;
      clearVisuals();
      showAnonInstant();
    } else {
      // Land on name reveal of previous rank (or finale if 1st completed — we land on name)
      step = prev.rank === 1 ? 3 : 3;
      showTopAtStep(3, { animateLed: false });
    }
    updateChromeLabels();
  }

  function hardReset() {
    clearVisuals();
    index = 0;
    step = 0;
    started = false;
    prepareItem();
    setStatus(usingTestData ? 'テストデータ · 最初から' : '本番スナップショット · 最初から');
  }

  function requestReset() {
    if (!started && index === 0 && step === 0) {
      hardReset();
      return;
    }
    const live = !usingTestData && !(isSampleLive && isSampleLive());
    if (live) {
      const ok = confirm(
        '本番発表の途中です。最初からやり直しますか？\n（誤操作防止の確認です。データ自体は消えません）'
      );
      if (!ok) return;
    } else if (started) {
      if (!confirm('予行演習を最初からに戻しますか？')) return;
    }
    hardReset();
  }

  function applySnapshot(snap, { test = false, includeLowestFirst = false } = {}) {
    snapshot = snap;
    usingTestData = !!test;
    sampleBanner.hidden = !test;
    sequence = buildAwardsSequence(snap, { includeLowestFirst });
    hardReset();
    if (!sequence.length) {
      setStatus('表彰対象がありません');
      nextBtn.disabled = true;
    }
  }

  function beginFromEntries(entries, { test = false } = {}) {
    const includeLowestFirst = !!(includeLowCheck && includeLowCheck.checked);
    const pf = preflightAwards(entries);
    if (!pf.ok) {
      alert(`表彰を開始できません:\n- ${pf.blockers.join('\n- ')}`);
      return false;
    }
    if (pf.warnings.length) {
      const ok = confirm(
        `開始前の確認が必要です:\n- ${pf.warnings.join('\n- ')}\n\n同点は自動では決めません。このままスナップショットを固定して開始しますか？`
      );
      if (!ok) return false;
    }
    const snap = freezeAwardsSnapshot(entries);
    applySnapshot(snap, { test, includeLowestFirst });
    return true;
  }

  function openAwards({ test = false } = {}) {
    let entries;
    if (test) {
      entries = buildSampleEntries(30);
    } else {
      entries = typeof getLiveEntries === 'function' ? getLiveEntries() : [];
    }
    if (!beginFromEntries(entries, { test })) return false;
    open = true;
    root.classList.add('open');
    root.classList.remove('venue');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    return true;
  }

  function closeAwards() {
    if (animating) return;
    clearVisuals();
    setLedDebug(false);
    open = false;
    root.classList.remove('open', 'venue');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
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

  function toggleVenueChrome() {
    const enteringVenue = !root.classList.contains('venue');
    root.classList.toggle('venue');
    // Venue view must never show LED debug marks or the opt-in toggle chrome.
    if (enteringVenue) setLedDebug(false);
  }

  function requestFullscreen() {
    const el = stage;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) {
      setStatus('この環境では全画面非対応です');
      return;
    }
    Promise.resolve(req.call(el)).catch(() => setStatus('全画面を開始できませんでした'));
  }

  function showLowestOnly() {
    if (!snapshot) {
      setStatus('先に表彰を開始してください');
      return;
    }
    // Hide TOP name from DOM while anonymous module is up (no names in DOM/aria for this view).
    nameEl.textContent = '';
    nameEl.classList.remove('on');
    badge.alt = '';
    const scores = snapshot.lowest3Scores.slice();
    anonScoresEl.textContent = scores.join('　 /　 ');
    anonEl.classList.add('on');
    setStatus('下位3スコア（氏名非公開・独立モジュール）');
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
      if (root.classList.contains('venue')) toggleVenueChrome();
      else closeAwards();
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

    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      advance();
    });
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      goBack();
    });
    resetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      requestReset();
    });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAwards();
    });
    fullBtn.addEventListener('click', (e) => {
      e.stopPropagation();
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
    stage.addEventListener('click', () => {
      if (!nextBtn.disabled) advance();
    });
    document.addEventListener('keydown', onKey);
  }

  initDom();

  return {
    open: openAwards,
    close: closeAwards,
    preflightAwards,
    freezeAwardsSnapshot,
    buildAwardsSequence,
    /** @internal test helpers */
    _state: () => ({ index, step, animating, sequence, usingTestData, snapshot })
  };
}

export { preflightAwards, freezeAwardsSnapshot, withRanks, buildSampleEntries };
