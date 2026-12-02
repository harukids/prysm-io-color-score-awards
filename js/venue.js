/**
 * Venue-only window — renders BroadcastChannel payloads.
 * No operator chrome, no mode banners, no unrevealed names.
 */
import { createVenueSubscriber } from './venue-channel.js';
import { getImageObjectUrl } from './media-store.js';

let currentObjectUrl = null;
function revokeUrl() {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
}

const BADGE_SRC = {
  1: 'assets/awards/badge-1.png',
  2: 'assets/awards/badge-2.png',
  3: 'assets/awards/badge-3.png',
  4: 'assets/awards/badge-4.png',
  5: 'assets/awards/badge-5.png'
};

const root = document.getElementById('venueContent');
const wait = document.getElementById('venueWait');

function show(html) {
  revokeUrl();
  if (wait) wait.hidden = true;
  root.innerHTML = html;
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;');
}

function render(state) {
  if (!state || state.type === 'idle') {
    show('');
    if (wait) {
      wait.hidden = false;
      wait.textContent = '運営画面からの表示を待っています…';
    }
    return;
  }

  if (state.type === 'opening' || state.type === 'ending') {
    const thanks =
      state.type === 'ending' && state.thankYou
        ? `<p class="title-thanks">${esc(state.thankYou)}</p>`
        : '';
    show(`<div class="title-card on">
      ${state.mainTitle ? `<p class="title-main">${esc(state.mainTitle)}</p>` : ''}
      ${state.subTitle ? `<p class="title-sub">${esc(state.subTitle)}</p>` : ''}
      ${thanks}
      ${state.eventName ? `<p class="title-meta">${esc(state.eventName)}</p>` : ''}
      ${state.date ? `<p class="title-meta">${esc(state.date)}</p>` : ''}
      ${state.organizer ? `<p class="title-meta">${esc(state.organizer)}</p>` : ''}
    </div>`);
    return;
  }

  if (state.type === 'worst') {
    if (state.phase === 'pre') {
      show('');
      return;
    }
    if (state.phase === 'solo') {
      show(`<div class="anonymous on">
        <div class="worst-solo">
          <p class="worst-label">WORST ${esc(state.label)}</p>
          <p class="worst-score">${state.score != null ? Number(state.score).toLocaleString('ja-JP') : ''}</p>
        </div>
        <p class="anon-note on">氏名は発表しません</p>
      </div>`);
      return;
    }
    if (state.phase === 'lineup') {
      const rows = (state.lineup || [])
        .map(
          (r) =>
            `<li><span class="worst-tag">WORST ${r.label}</span><span class="worst-num">${r.score != null ? Number(r.score).toLocaleString('ja-JP') : ''}</span></li>`
        )
        .join('');
      show(`<div class="anonymous on">
        <div class="worst-lineup">
          <p class="worst-lineup-kicker">COLOR SCORE</p>
          <ul class="worst-lineup-list">${rows}</ul>
        </div>
        <p class="anon-note on">氏名は発表しません</p>
      </div>`);
    }
    return;
  }

  if (state.type === 'best') {
    const badge = state.showEmblem
      ? `<img class="badge on" src="${BADGE_SRC[state.rank] || BADGE_SRC[5]}" alt="">`
      : '';
    const score = state.showScore
      ? `<div class="score on"><span>${Number(state.score).toLocaleString('ja-JP')}</span><small>COLOR SCORE</small></div>`
      : '';
    const name = state.showName ? `<div class="name on">${esc(state.name)} 様</div>` : '';
    const plat = state.platinum ? `<div class="platinum on">✧ PLATINUM ✧</div>` : '';
    show(`${badge}${score}${name}${plat}`);
    return;
  }

  if (state.type === 'overview' || state.type === 'final') {
    const rows = (state.fields || [])
      .map((f) => `<li><span class="stats-label">${esc(f.label)}</span><span class="stats-value">${esc(f.value)}</span></li>`)
      .join('');
    const pct = (state.pctRows || [])
      .map((r) => `<li><span style="color:${r.hex}">${esc(r.en)}</span> ${r.pct}%</li>`)
      .join('');
    show(`<div class="stats-panel on">
      <p class="stats-title">${esc(state.title)}</p>
      <ul class="stats-list">${rows}</ul>
      ${pct ? `<ul class="stats-pct">${pct}</ul>` : ''}
    </div>`);
    return;
  }

  if (state.type === 'distribution') {
    const bands = (state.bands || [])
      .map((b) => {
        const count = state.showCounts ? `<span class="dist-count">${b.count}</span>` : '';
        const pct = state.showPct ? `<span class="dist-pct">${b.pct}%</span>` : '';
        const bar = state.showChart
          ? `<span class="dist-bar" style="width:${Math.max(4, b.pct)}%;background:${b.hex}"></span>`
          : '';
        return `<li><span class="dist-name" style="color:${b.hex}">${esc(b.en)}</span>${bar}${count}${pct}</li>`;
      })
      .join('');
    const plat =
      state.platinum != null
        ? `<p class="dist-platinum">PLATINUM（PURPLE内） ${state.platinum} 人</p>`
        : '';
    const note = state.noteRounding
      ? `<p class="dist-note">※ 割合は四捨五入のため合計が100%にならない場合があります</p>`
      : '';
    show(`<div class="dist-panel on">
      <p class="dist-title">COLOR DISTRIBUTION</p>
      <ul class="dist-bars">${bands}</ul>
      ${plat}${note}
    </div>`);
    return;
  }

  if (state.type === 'winners') {
    if (state.empty || !state.people?.length) {
      show(`<div class="winners-panel on"><p class="winners-title">WINNERS</p><p class="winners-empty">受賞者データがありません</p></div>`);
      return;
    }
    const rows = state.people
      .map((p) => {
        const plat = state.showPlatinum && p.platinum ? '<span class="win-plat">PLATINUM</span>' : '';
        return `<li>
          <img class="win-badge" src="${BADGE_SRC[p.rank] || BADGE_SRC[5]}" alt="">
          <span class="win-rank">${p.rank}</span>
          <span class="win-name">${esc(p.name)}</span>
          <span class="win-score">${Number(p.score).toLocaleString('ja-JP')}</span>
          ${plat}
        </li>`;
      })
      .join('');
    show(`<div class="winners-panel on"><p class="winners-title">WINNERS</p><ul class="winners-list">${rows}</ul></div>`);
    return;
  }

  if (state.type === 'customImage') {
    show(`<div class="custom-image-panel on"><img id="venueCustomImg" alt="${esc(state.label || '')}"></div>`);
    if (state.imageId) {
      getImageObjectUrl(state.imageId)
        .then((url) => {
          const img = document.getElementById('venueCustomImg');
          if (!img || !url) return;
          currentObjectUrl = url;
          img.src = url;
        })
        .catch(() => {});
    }
    return;
  }

  if (state.type === 'customText') {
    show(`<div class="custom-text-panel on">
      ${state.title ? `<p class="custom-text-title">${esc(state.title)}</p>` : ''}
      ${state.subTitle ? `<p class="custom-text-sub">${esc(state.subTitle)}</p>` : ''}
      ${state.body ? `<p class="custom-text-body">${esc(state.body)}</p>` : ''}
    </div>`);
  }
}

const sub = createVenueSubscriber((msg) => {
  if (!msg || msg.v !== 1) return;
  if (msg.kind === 'state') render(msg.state);
});

if (!sub.supported) {
  if (wait) wait.textContent = 'このブラウザは BroadcastChannel に対応していません';
}
