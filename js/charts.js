import {
  COLOR_HEX,
  COLOR_LABELS,
  GLOBAL_PCT,
  colorCounts,
  BAND_MIN,
  BAND_MAX,
  isPlatinum
} from './ranking.js';

export function renderCompareChart(el, entries) {
  el.replaceChildren();
  const { counts, total } = colorCounts(entries);

  const legend = document.createElement('p');
  legend.className = 'chart-note';
  legend.textContent =
    '灰色＝GLOBAL（2026年1〜4月・約180万スキャン・2.0アルゴリズム）／カラー＝TODAY。世界人口比ではありません。';
  el.append(legend);

  COLOR_LABELS.forEach((label, i) => {
    const row = document.createElement('div');
    row.className = 'compare-row';
    const name = document.createElement('span');
    name.className = 'compare-label';
    name.style.color = COLOR_HEX[i];
    name.textContent = label;

    const bars = document.createElement('div');
    bars.className = 'compare-bars';

    const g = document.createElement('div');
    g.className = 'compare-bar global';
    g.style.width = `${Math.max(2, GLOBAL_PCT[i])}%`;
    g.title = `GLOBAL ${GLOBAL_PCT[i]}%`;

    const tPct = total ? (counts[i] / total) * 100 : 0;
    const t = document.createElement('div');
    t.className = 'compare-bar today';
    t.style.width = `${Math.max(total ? 2 : 0, tPct)}%`;
    t.style.background = COLOR_HEX[i];
    t.title = `TODAY ${tPct.toFixed(1)}%`;

    bars.append(g, t);

    const nums = document.createElement('span');
    nums.className = 'compare-nums';
    nums.textContent = `${GLOBAL_PCT[i]}% / ${tPct.toFixed(1)}%（${counts[i]}人）`;

    row.append(name, bars, nums);
    el.append(row);
  });
}

export function renderDistributionCards(el, entries) {
  el.replaceChildren();
  const { counts, platinum, total } = colorCounts(entries);
  COLOR_LABELS.forEach((label, i) => {
    const card = document.createElement('div');
    card.className = 'dist-card';
    card.style.setProperty('--band', COLOR_HEX[i]);
    const pct = total ? ((counts[i] / total) * 100).toFixed(1) : '0.0';
    card.innerHTML = `
      <div class="dist-swatch" aria-hidden="true"></div>
      <div>
        <strong>${label}</strong>
        <small>${BAND_MIN[i]}–${BAND_MAX[i]}</small>
      </div>
      <div class="dist-stat">${counts[i]}<span>人</span></div>
      <div class="dist-pct">${pct}%</div>
    `;
    el.append(card);
  });
  const note = document.createElement('p');
  note.className = 'chart-note';
  note.textContent = `プラチナメダリオン（1000–1200）はパープル内の特別表示です。本日 ${platinum} 名（パープル人数に1回のみ計上）。`;
  el.append(note);
}

/** SVG circular gauge 0–1200 aligned to color boundaries. */
export function renderGauge(svg, score) {
  const s = Number.isFinite(score) ? Math.min(1200, Math.max(0, score)) : null;
  const r = 86;
  const cx = 100;
  const cy = 100;
  const circ = 2 * Math.PI * r;
  const bands = [
    { from: 0, to: 200, color: COLOR_HEX[0] },
    { from: 200, to: 300, color: COLOR_HEX[1] },
    { from: 300, to: 400, color: COLOR_HEX[2] },
    { from: 400, to: 550, color: COLOR_HEX[3] },
    { from: 550, to: 750, color: COLOR_HEX[4] },
    { from: 750, to: 1200, color: COLOR_HEX[5] }
  ];

  let arcs = '';
  for (const b of bands) {
    const start = (b.from / 1200) * circ;
    const len = ((b.to - b.from) / 1200) * circ;
    arcs += `<circle class="gauge-band" cx="${cx}" cy="${cy}" r="${r}"
      stroke="${b.color}" stroke-width="14" fill="none"
      stroke-dasharray="${len} ${circ - len}"
      stroke-dashoffset="${-start}"
      transform="rotate(-90 ${cx} ${cy})" />`;
  }

  const needleAngle = s == null ? -90 : -90 + (s / 1200) * 360;
  let bandLabel = '—';
  if (s != null) {
    bandLabel = isPlatinum(s)
      ? 'PLATINUM'
      : COLOR_LABELS[s < 200 ? 0 : s < 300 ? 1 : s < 400 ? 2 : s < 550 ? 3 : s < 750 ? 4 : 5];
  }

  svg.innerHTML = `
    <defs>
      <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.5" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="96" fill="rgba(8,14,24,.55)" stroke="rgba(255,255,255,.08)" />
    ${arcs}
    <circle cx="${cx}" cy="${cy}" r="68" fill="rgba(7,11,20,.85)" stroke="rgba(255,255,255,.06)" />
    <text x="${cx}" y="${cy - 6}" text-anchor="middle" class="gauge-score">${s == null ? '—' : s}</text>
    <text x="${cx}" y="${cy + 22}" text-anchor="middle" class="gauge-band-label">${bandLabel}</text>
    <g transform="rotate(${needleAngle} ${cx} ${cy})" filter="url(#gaugeGlow)">
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 78}" stroke="#e8fff8" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="5" fill="#e8fff8"/>
    </g>
  `;
}
