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

const LAMP_SVG = `<svg viewBox="0 0 1648 928" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<rect class="lamp" fill="#ff2549" height="22" rx="11" style="color:#ff2549" transform="rotate(226.6929784376289 849 645)" width="54" x="822" y="634"></rect>
<rect class="lamp" fill="#ff2549" height="22" rx="11" style="color:#ff2549" transform="rotate(242.55354482633987 800 582)" width="54" x="773" y="571"></rect>
<rect class="lamp" fill="#ff2549" height="22" rx="11" style="color:#ff2549" transform="rotate(257.93223104134665 768 510)" width="54" x="741" y="499"></rect>
<rect class="lamp" fill="#ff922c" height="22" rx="11" style="color:#ff922c" transform="rotate(-86.87432466506118 765 432)" width="54" x="738" y="421"></rect>
<rect class="lamp" fill="#ff922c" height="22" rx="11" style="color:#ff922c" transform="rotate(-71.38042524408866 779 354)" width="54" x="752" y="343"></rect>
<rect class="lamp" fill="#ff922c" height="22" rx="11" style="color:#ff922c" transform="rotate(-55.441058352771535 817 282)" width="54" x="790" y="271"></rect>
<rect class="lamp" fill="#eaff35" height="22" rx="11" style="color:#eaff35" transform="rotate(-39.98202036136544 871 225)" width="54" x="844" y="214"></rect>
<rect class="lamp" fill="#eaff35" height="22" rx="11" style="color:#eaff35" transform="rotate(-24.32807211364029 940 187)" width="54" x="913" y="176"></rect>
<rect class="lamp" fill="#eaff35" height="22" rx="11" style="color:#eaff35" transform="rotate(-8.158147275809085 1017 162)" width="54" x="990" y="151"></rect>
<rect class="lamp" fill="#20f77a" height="22" rx="11" style="color:#20f77a" transform="rotate(8.158147275809085 1099 162)" width="54" x="1072" y="151"></rect>
<rect class="lamp" fill="#20f77a" height="22" rx="11" style="color:#20f77a" transform="rotate(24.32807211364029 1176 187)" width="54" x="1149" y="176"></rect>
<rect class="lamp" fill="#20f77a" height="22" rx="11" style="color:#20f77a" transform="rotate(39.982020361365436 1245 225)" width="54" x="1218" y="214"></rect>
<rect class="lamp" fill="#386dff" height="22" rx="11" style="color:#386dff" transform="rotate(55.441058352771506 1299 282)" width="54" x="1272" y="271"></rect>
<rect class="lamp" fill="#386dff" height="22" rx="11" style="color:#386dff" transform="rotate(71.38042524408866 1337 354)" width="54" x="1310" y="343"></rect>
<rect class="lamp" fill="#386dff" height="22" rx="11" style="color:#386dff" transform="rotate(86.87432466506118 1351 432)" width="54" x="1324" y="421"></rect>
<rect class="lamp" fill="#b34bff" height="22" rx="11" style="color:#b34bff" transform="rotate(102.06776895865333 1348 510)" width="54" x="1321" y="499"></rect>
<rect class="lamp" fill="#b34bff" height="22" rx="11" style="color:#b34bff" transform="rotate(117.44645517366013 1316 582)" width="54" x="1289" y="571"></rect>
<rect class="lamp" fill="#b34bff" height="22" rx="11" style="color:#b34bff" transform="rotate(133.30702156237112 1267 645)" width="54" x="1240" y="634"></rect>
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
    open = false;
    root.classList.remove('open', 'venue');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function toggleVenueChrome() {
    root.classList.toggle('venue');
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
    // Inject SVG lamps once
    if (!stage.querySelector('svg')) {
      stage.insertAdjacentHTML('beforeend', LAMP_SVG);
    }
    lamps = [...stage.querySelectorAll('.lamp')];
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
