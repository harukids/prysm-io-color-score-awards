/**
 * OPENING / ENDING cinematic visuals.
 * Uses dedicated angled art + per-LED masks (not BEST frontal gauge coords).
 */
import { OPENING_LED_LAYOUT, ENDING_LED_LAYOUT } from './opening-ending-leds.js';

const OPENING_BASE = 'assets/awards/opening/led_off.jpg';
const OPENING_LED_DIR = 'assets/awards/opening/';
const ENDING_BASE = 'assets/awards/ending/led_off.jpg';
const ENDING_LED_DIR = 'assets/awards/ending/';

const OPENING_MS = 7000;
const ENDING_MS = 8000;

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function clearTimers(timers) {
  timers.forEach(clearTimeout);
  timers.length = 0;
}

function buildLedLayer(host, layout, baseDir) {
  host.innerHTML = '';
  const leds = layout.leds || [];
  return leds.map((led) => {
    const el = document.createElement('img');
    el.className = 'oe-led';
    el.alt = '';
    el.draggable = false;
    el.decoding = 'async';
    el.src = `${baseDir}${led.file}`;
    el.style.left = `${led.left_pct}%`;
    el.style.top = `${led.top_pct}%`;
    el.style.width = `${led.width_pct}%`;
    el.style.height = `${led.height_pct}%`;
    host.appendChild(el);
    return el;
  });
}

/**
 * @param {HTMLElement} root stage root (.awards-stage)
 */
export function createOpeningEndingVisual(root) {
  const panel = root.querySelector('#awardsOeStage');
  const baseImg = root.querySelector('#awardsOeBase');
  const ledHost = root.querySelector('#awardsOeLeds');
  const veil = root.querySelector('#awardsOeVeil');
  const typeRoot = root.querySelector('#awardsOeType');
  const brand = root.querySelector('#awardsOeBrand');
  const title = root.querySelector('#awardsOeTitle');
  const thanks = root.querySelector('#awardsOeThanks');
  const dateEl = root.querySelector('#awardsOeDate');
  const awardsBg = root.querySelector('.awards-bg');
  const awardsLamps = () => root.querySelector('svg.awards-lamps');

  /** @type {HTMLImageElement[]} */
  let ledEls = [];
  /** @type {number[]} */
  const timers = [];
  let mode = null; // 'opening' | 'ending' | null
  let finished = false;
  let onSettle = null;

  function setBestChromeVisible(visible) {
    if (awardsBg) awardsBg.hidden = !visible;
    const lamps = awardsLamps();
    if (lamps) lamps.style.visibility = visible ? '' : 'hidden';
  }

  function resetType() {
    [brand, title, thanks, dateEl].forEach((el) => {
      if (!el) return;
      el.classList.remove('on');
      el.hidden = true;
      el.textContent = '';
    });
    typeRoot?.classList.remove('ending', 'opening', 'looping');
  }

  function applyCopy(settings, { ending }) {
    const s = settings || {};
    const main = String(s.mainTitle || 'PRYSM iO').trim();
    const sub = String(s.subTitle || 'COLOR SCORE AWARDS').trim();
    const date = String(s.date || '').trim();
    const ty = String(s.thankYou || 'Thank you').trim();

    if (brand) {
      // Keep ™ if present in settings; default shows PRYSM iO™
      brand.textContent = main.includes('™') ? main : main === 'PRYSM iO' ? 'PRYSM iO™' : main;
      brand.hidden = !brand.textContent;
    }
    if (title) {
      title.textContent = sub;
      title.hidden = !sub;
    }
    if (thanks) {
      thanks.textContent = ending ? ty || 'Thank you' : '';
      thanks.hidden = !ending || !thanks.textContent;
    }
    if (dateEl) {
      dateEl.textContent = date;
      dateEl.hidden = !date;
    }
  }

  /** LED index 0 = red end, n-1 = purple end (measured layout). */
  function setLedRangeOn(fromIdx, toIdxInclusive) {
    const lo = Math.min(fromIdx, toIdxInclusive);
    const hi = Math.max(fromIdx, toIdxInclusive);
    ledEls.forEach((el, i) => {
      el.classList.toggle('on', i >= lo && i <= hi);
    });
  }

  function setAllLeds(on) {
    ledEls.forEach((el) => el.classList.toggle('on', !!on));
  }

  /** OPENING: light red → purple (0, then 0..1, …, all). */
  function lightRedToPurple({ stepMs = 90, then = null } = {}) {
    const n = ledEls.length;
    let lit = 0;
    const tick = () => {
      if (lit > n) {
        then?.();
        return;
      }
      if (lit === 0) setAllLeds(false);
      else setLedRangeOn(0, lit - 1);
      lit += 1;
      timers.push(setTimeout(tick, stepMs));
    };
    tick();
  }

  /** ENDING light-up: purple → red (n-1 alone, then n-2..n-1, …, all). */
  function lightPurpleToRed({ stepMs = 90, then = null } = {}) {
    const n = ledEls.length;
    let lit = 0;
    const tick = () => {
      if (lit > n) {
        then?.();
        return;
      }
      if (lit === 0) setAllLeds(false);
      else setLedRangeOn(n - lit, n - 1);
      lit += 1;
      timers.push(setTimeout(tick, stepMs));
    };
    tick();
  }

  /**
   * ENDING extinguish: purple → red only.
   * Turn off n-1, then n-2, …, then 0. Red must never extinguish first.
   */
  function extinguishPurpleToRed({ stepMs = 70, then = null } = {}) {
    const n = ledEls.length;
    let offFrom = n; // next index to turn off (exclusive end of remaining on-range)
    const tick = () => {
      if (offFrom <= 0) {
        setAllLeds(false);
        then?.();
        return;
      }
      offFrom -= 1; // turn off this purple-side index
      if (offFrom <= 0) setAllLeds(false);
      else setLedRangeOn(0, offFrom - 1); // keep red..just-before-off
      timers.push(setTimeout(tick, stepMs));
    };
    tick();
  }

  function stop() {
    clearTimers(timers);
    finished = false;
    mode = null;
    onSettle = null;
    panel?.classList.remove('on', 'looping', 'opening', 'ending');
    if (panel) panel.hidden = true;
    if (veil) {
      veil.style.opacity = '1';
      veil.hidden = false;
    }
    setAllLeds(false);
    resetType();
    setBestChromeVisible(true);
  }

  function showFinalOpening() {
    clearTimers(timers);
    if (veil) veil.style.opacity = '0';
    setAllLeds(true);
    brand?.classList.add('on');
    title?.classList.add('on');
    if (dateEl && !dateEl.hidden) dateEl.classList.add('on');
    panel?.classList.add('looping');
    typeRoot?.classList.add('looping');
  }

  function showFinalEnding() {
    clearTimers(timers);
    if (veil) veil.style.opacity = '0';
    setAllLeds(false);
    brand?.classList.add('on');
    title?.classList.add('on');
    thanks?.classList.add('on');
    if (dateEl && !dateEl.hidden) dateEl.classList.add('on');
    // Hold — do not veil / do not auto-exit
    panel?.classList.remove('looping');
  }

  function settle() {
    finished = true;
    try {
      onSettle?.();
    } catch {
      /* ignore */
    }
  }

  function startOpening(settings, opts = {}) {
    stop();
    mode = 'opening';
    finished = false;
    onSettle = typeof opts.onSettle === 'function' ? opts.onSettle : null;
    setBestChromeVisible(false);
    if (!panel || !baseImg || !ledHost) return;

    baseImg.src = OPENING_BASE;
    ledEls = buildLedLayer(ledHost, OPENING_LED_LAYOUT, OPENING_LED_DIR);
    applyCopy(settings, { ending: false });
    typeRoot?.classList.add('opening');
    panel.hidden = false;
    panel.classList.add('on', 'opening');
    if (veil) {
      veil.hidden = false;
      veil.style.opacity = '1';
    }

    if (prefersReducedMotion()) {
      showFinalOpening();
      settle();
      return;
    }

    // 0–0.7s: unveil space
    timers.push(
      setTimeout(() => {
        if (veil) veil.style.opacity = '0';
      }, 80)
    );

    // 0.7–3.2s: LED red → purple
    timers.push(
      setTimeout(() => {
        lightRedToPurple({ stepMs: 120 });
      }, 700)
    );

    // ~3.0s title
    timers.push(
      setTimeout(() => {
        brand?.classList.add('on');
        title?.classList.add('on');
      }, 3000)
    );

    // ~4.4s date (does not loop-animate later)
    timers.push(
      setTimeout(() => {
        if (dateEl && !dateEl.hidden) dateEl.classList.add('on');
      }, 4400)
    );

    // ~5.5s elegant loop (title/date stay static)
    timers.push(
      setTimeout(() => {
        panel.classList.add('looping');
        typeRoot?.classList.add('looping');
        settle();
      }, 5500)
    );
  }

  function startEnding(settings, opts = {}) {
    stop();
    mode = 'ending';
    finished = false;
    onSettle = typeof opts.onSettle === 'function' ? opts.onSettle : null;
    setBestChromeVisible(false);
    if (!panel || !baseImg || !ledHost) return;

    baseImg.src = ENDING_BASE;
    ledEls = buildLedLayer(ledHost, ENDING_LED_LAYOUT, ENDING_LED_DIR);
    applyCopy(settings, { ending: true });
    typeRoot?.classList.add('ending');
    panel.hidden = false;
    panel.classList.add('on', 'ending');
    if (veil) {
      veil.hidden = false;
      veil.style.opacity = '1';
    }

    if (prefersReducedMotion()) {
      // Final hold: typography on, LEDs off (after extinguish)
      if (veil) veil.style.opacity = '0';
      brand?.classList.add('on');
      title?.classList.add('on');
      thanks?.classList.add('on');
      if (dateEl && !dateEl.hidden) dateEl.classList.add('on');
      settle();
      return;
    }

    timers.push(
      setTimeout(() => {
        if (veil) veil.style.opacity = '0';
      }, 60)
    );

    // Title
    timers.push(
      setTimeout(() => {
        brand?.classList.add('on');
        title?.classList.add('on');
        if (dateEl && !dateEl.hidden) dateEl.classList.add('on');
      }, 700)
    );

    // Thank you
    timers.push(
      setTimeout(() => {
        thanks?.classList.add('on');
      }, 1800)
    );

    // LED light-up purple → red
    timers.push(
      setTimeout(() => {
        lightPurpleToRed({ stepMs: 110 });
      }, 3000)
    );

    // Extinguish purple → red (never red-first), then hold
    timers.push(
      setTimeout(() => {
        extinguishPurpleToRed({
          stepMs: 80,
          then: () => settle()
        });
      }, 5600)
    );
  }

  /** Jump to settled frame (manual skip / back restore). */
  function snapToEnd() {
    if (mode === 'opening') {
      showFinalOpening();
      settle();
    } else if (mode === 'ending') {
      showFinalEnding();
      settle();
    }
  }

  function isActive() {
    return !!mode && panel && !panel.hidden;
  }

  function isFinished() {
    return finished;
  }

  function currentMode() {
    return mode;
  }

  return {
    startOpening,
    startEnding,
    stop,
    snapToEnd,
    isActive,
    isFinished,
    currentMode,
    OPENING_MS,
    ENDING_MS
  };
}
