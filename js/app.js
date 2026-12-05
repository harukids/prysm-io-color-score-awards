import {
  loadEntries,
  saveEntries,
  loadMeta,
  saveMeta,
  downloadBlob
} from './store.js';
import { parseVoiceText, validateEntry } from './parse.js';
import {
  COLOR_HEX,
  COLOR_LABELS,
  withRanks,
  stats,
  topN,
  lowestN,
  buildSampleEntries,
  fifthBoundaryTie
} from './ranking.js';
import { renderCompareChart, renderDistributionCards, renderGauge } from './charts.js';
import { exportPresentation } from './pptx-export.js';
import { createAwardsController } from './awards.js';
import { createPresentationBuilder } from './presentation-builder.js';
import { loadPresentationConfig } from './presentation-config.js';

const $ = (id) => document.getElementById(id);

let entries = loadEntries();
let meta = loadMeta();
let editingId = null;
let liveLocked = false;
let presentationConfig = loadPresentationConfig();
const undoStack = [];

function setLiveUiLock(on) {
  liveLocked = !!on;
  document.body.classList.toggle('live-locked', liveLocked);
  const pill = $('modePill');
  if (pill && liveLocked) {
    pill.textContent = 'LIVE LOCKED';
    pill.className = 'pill warn';
  }
}

function setStatus(msg, isError = false) {
  const el = $('status');
  el.textContent = msg || '';
  el.classList.toggle('error', !!isError);
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function persist() {
  try {
    saveEntries(entries);
    saveMeta(meta);
  } catch {
    setStatus('端末保存に失敗しました。復元用JSONを保存してください。', true);
  }
  renderAll();
}

function pushUndo(snapshot, label) {
  undoStack.push({ entries: structuredClone(snapshot), label });
  if (undoStack.length > 30) undoStack.shift();
  $('undoBtn').disabled = undoStack.length === 0;
}

function switchPanel(name) {
  document.querySelectorAll('.tab').forEach((tab) => {
    const on = tab.dataset.panel === name;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.panel').forEach((panel) => {
    const on = panel.id === `panel-${name}`;
    panel.classList.toggle('active', on);
    panel.hidden = !on;
  });
  if (name === 'analysis' || name === 'ranking') renderAll();
}

function clearForm() {
  editingId = null;
  ['voice', 'name', 'score'].forEach((id) => ($(id).value = ''));
  $('saveBtn').textContent = '確認して登録';
  renderGauge($('gauge'), null);
}

function parseVoice() {
  const result = parseVoiceText($('voice').value);
  if (!result.ok) {
    setStatus(result.error, true);
    return;
  }
  $('name').value = result.name;
  $('score').value = String(result.score);
  renderGauge($('gauge'), result.score);
  setStatus('認識結果を確認してから登録してください。');
}

function saveEntry() {
  if (liveLocked) {
    setStatus('LIVE発表中は測定データを変更できません。発表を終了してから編集してください。', true);
    return;
  }
  const validated = validateEntry($('name').value, $('score').value);
  if (!validated.ok) {
    setStatus(validated.error, true);
    return;
  }
  const { name, score } = validated;
  const dup = entries.some((x) => x.name === name && x.id !== editingId);
  if (dup && !confirm(`「${name}」は登録済みです。追加しますか？`)) {
    setStatus('登録をキャンセルしました。');
    return;
  }
  pushUndo(entries, editingId ? '編集前' : '追加前');
  if (editingId) {
    entries = entries.map((x) => (x.id === editingId ? { ...x, name, score, sample: false } : x));
  } else {
    entries.push({
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      name,
      score,
      sample: false
    });
  }
  meta.isSample = entries.every((x) => x.sample);
  clearForm();
  setStatus(`${name} / ${score} を登録しました`);
  toast('登録しました（端末内に自動保存）');
  persist();
}

function undo() {
  const last = undoStack.pop();
  $('undoBtn').disabled = undoStack.length === 0;
  if (!last) return;
  entries = last.entries;
  meta.isSample = entries.length > 0 && entries.every((x) => x.sample);
  setStatus(`${last.label}の状態に戻しました`);
  persist();
}

function editEntry(id) {
  const x = entries.find((e) => e.id === id);
  if (!x) return;
  editingId = id;
  $('name').value = x.name;
  $('score').value = String(x.score);
  $('saveBtn').textContent = '変更を保存';
  renderGauge($('gauge'), x.score);
  switchPanel('input');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  setStatus('内容を修正して「変更を保存」を押してください。');
}

function deleteEntry(id) {
  const x = entries.find((e) => e.id === id);
  if (!x) return;
  if (!confirm(`「${x.name}」を削除しますか？`)) return;
  pushUndo(entries, '削除前');
  entries = entries.filter((e) => e.id !== id);
  meta.isSample = entries.length > 0 && entries.every((e) => e.sample);
  toast('削除しました（元に戻すで復活可）');
  persist();
}

function renderRankItem(x, opts = {}) {
  const el = document.createElement('article');
  el.className = `rank-item${opts.top ? ' top' : ''}${opts.low ? ' low' : ''}`;
  const color = COLOR_HEX[x.band];
  el.innerHTML = `
    <div class="rank-no">${x.rank}</div>
    <div>
      <div class="name">${escapeHtml(x.name)}${x.platinum ? '<span class="platinum-tag">PLATINUM</span>' : ''}</div>
      <div class="meta">${COLOR_LABELS[x.band]} · ${x.score >= 0 ? '' : ''}${opts.showActions ? '' : ''}</div>
      ${
        opts.showActions
          ? `<div class="row-actions">
              <button type="button" class="btn secondary" data-edit="${x.id}">編集</button>
              <button type="button" class="btn danger" data-del="${x.id}">削除</button>
            </div>`
          : ''
      }
    </div>
    <div class="score-chip" style="color:${color}">${x.score}</div>
  `;
  const metaEl = el.querySelector('.meta');
  metaEl.textContent = `${COLOR_LABELS[x.band]}${x.platinum ? ' / Platinum medallion' : ''}`;
  return el;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderAll() {
  const ranked = withRanks(entries);
  const st = stats(entries);

  $('countPill').textContent = `${st.count} / 目安30人`;
  const modePill = $('modePill');
  if (meta.isSample) {
    modePill.textContent = 'SAMPLE DATA';
    modePill.className = 'pill sample';
  } else {
    modePill.textContent = 'LIVE DATA';
    modePill.className = 'pill live';
  }

  $('statsGrid').innerHTML = `
    <div class="stat"><strong>${st.count}</strong><span>測定人数</span></div>
    <div class="stat"><strong>${st.avg == null ? '—' : st.avg.toFixed(1)}</strong><span>平均</span></div>
    <div class="stat"><strong>${st.max ?? '—'}</strong><span>最高</span></div>
    <div class="stat"><strong>${st.min ?? '—'}</strong><span>最低</span></div>
  `;

  const top = topN(ranked, 5);
  const low = lowestN(ranked, 3);
  const topIds = new Set(top.map((x) => x.id));
  const lowIds = new Set(low.map((x) => x.id));

  const fill = (id, list, opts) => {
    const root = $(id);
    root.replaceChildren();
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'まだデータがありません。';
      root.append(p);
      return;
    }
    list.forEach((x) => root.append(renderRankItem(x, opts)));
  };

  fill('topList', top, { top: true, showActions: true });
  fill(
    'fullList',
    ranked,
    { showActions: true }
  );
  // mark top/low classes on full list
  $('fullList').querySelectorAll('.rank-item').forEach((node, i) => {
    const x = ranked[i];
    if (topIds.has(x.id)) node.classList.add('top');
    if (lowIds.has(x.id)) node.classList.add('low');
  });
  fill('lowList', low, { low: true, showActions: true });

  renderDistributionCards($('distCards'), entries);
  renderCompareChart($('compareChart'), entries);

  const scoreVal = Number($('score').value);
  renderGauge($('gauge'), Number.isInteger(scoreVal) ? scoreVal : null);

  // Sync presentation fields from meta when empty edits not mid-flight
  if (document.activeElement?.id !== 'event') $('event').value = meta.eventName;
  if (document.activeElement?.id !== 'date') $('date').value = meta.date;
  if (document.activeElement?.id !== 'mode') $('mode').value = meta.mode;
}

function backupCsv() {
  const ranked = withRanks(entries);
  const esc = (s) => `"${String(s).replaceAll('"', '""')}"`;
  const safeName = (n) => (/^[=+\-@]/.test(n) ? `'${n}` : n);
  const body = ranked
    .map((x) => [x.rank, esc(safeName(x.name)), x.score, COLOR_LABELS[x.band]].join(','))
    .join('\r\n');
  downloadBlob(
    new Blob([`\ufeff順位,氏名,スコア,色帯\r\n${body}`], { type: 'text/csv;charset=utf-8' }),
    'ranking-private.csv'
  );
  toast('CSVを保存しました（個人情報あり・公開禁止）');
}

function backupJson() {
  downloadBlob(
    new Blob([JSON.stringify({ meta, entries }, null, 2)], { type: 'application/json' }),
    'ranking-private.json'
  );
  toast('復元用JSONを保存しました（個人情報あり）');
}

async function restoreJson(file) {
  try {
    const raw = JSON.parse(await file.text());
    const list = Array.isArray(raw) ? raw : raw.entries;
    if (!Array.isArray(list)) throw new Error('format');
    const cleaned = list.map((x, i) => {
      if (typeof x.name !== 'string' || !x.name.trim()) throw new Error('name');
      if (!Number.isInteger(x.score) || x.score < 0 || x.score > 1200) throw new Error('score');
      return {
        id: typeof x.id === 'string' ? x.id : `restored-${i}`,
        name: x.name.trim(),
        score: x.score,
        sample: !!x.sample
      };
    });
    if (!confirm('現在のデータを置き換えますか？')) return;
    pushUndo(entries, '復元前');
    entries = cleaned;
    if (raw && raw.meta && typeof raw.meta === 'object') {
      meta = { ...meta, ...raw.meta };
    }
    meta.isSample = entries.length > 0 && entries.every((x) => x.sample);
    persist();
    toast('復元しました');
  } catch {
    alert('復元ファイルが不正です');
  }
}

function loadDemo() {
  if (!confirm('現在のデータを架空のサンプル30人に置き換えますか？')) return;
  pushUndo(entries, 'サンプル前');
  entries = buildSampleEntries(30);
  meta.isSample = true;
  persist();
  toast('SAMPLE DATA を読み込みました');
  switchPanel('ranking');
}

function resetAll() {
  if (!confirm('全データを削除しますか？この操作は元に戻せます（直後なら「元に戻す」）。')) return;
  pushUndo(entries, '全削除前');
  entries = [];
  meta.isSample = false;
  persist();
  toast('全データを削除しました');
}

async function onExport() {
  meta.eventName = $('event').value.trim() || meta.eventName;
  meta.date = $('date').value || meta.date;
  meta.mode = $('mode').value;
  saveMeta(meta);

  if (fifthBoundaryTie(withRanks(entries))) {
    alert('5位の境界が同点です。表彰対象を運営者で決めてから出力してください。');
    return;
  }
  try {
    $('exportBtn').disabled = true;
    await exportPresentation({
      entries,
      eventName: meta.eventName,
      date: meta.date,
      mode: meta.mode,
      consent: $('consent').checked
    });
    setStatus('PowerPoint を生成しました');
    toast('PPTXをダウンロードしました');
  } catch (e) {
    alert(e.message || String(e));
  } finally {
    $('exportBtn').disabled = false;
  }
}

function bind() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => switchPanel(tab.dataset.panel));
  });
  $('parseBtn').addEventListener('click', parseVoice);
  $('saveBtn').addEventListener('click', saveEntry);
  $('clearBtn').addEventListener('click', () => {
    clearForm();
    setStatus('入力をクリアしました');
  });
  $('undoBtn').addEventListener('click', undo);
  $('score').addEventListener('input', () => {
    const s = Number($('score').value);
    renderGauge($('gauge'), Number.isInteger(s) ? s : null);
  });
  $('voice').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      parseVoice();
    }
  });

  document.body.addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-del]');
    if (edit) editEntry(edit.getAttribute('data-edit'));
    if (del) deleteEntry(del.getAttribute('data-del'));
  });

  ['event', 'date', 'mode'].forEach((id) => {
    $(id).addEventListener('change', () => {
      meta.eventName = $('event').value.trim() || meta.eventName;
      meta.date = $('date').value || meta.date;
      meta.mode = $('mode').value;
      saveMeta(meta);
    });
  });

  $('exportBtn').addEventListener('click', onExport);
  $('csvBtn').addEventListener('click', backupCsv);
  $('jsonBtn').addEventListener('click', backupJson);
  $('restore').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (f) await restoreJson(f);
    e.target.value = '';
  });
  $('demoBtn').addEventListener('click', loadDemo);
  $('resetBtn').addEventListener('click', resetAll);

  const builderRoot = $('presentationBuilder');
  if (builderRoot) {
    createPresentationBuilder({
      root: builderRoot,
      onChange: (cfg) => {
        presentationConfig = cfg;
      }
    });
  }

  const awards = createAwardsController({
    root: $('awardsRoot'),
    getLiveEntries: () => entries,
    isSampleLive: () => !!meta.isSample,
    getPresentationConfig: () => presentationConfig || loadPresentationConfig(),
    onLiveLockChange: (on) => {
      setLiveUiLock(on);
      if (!on) renderAll();
    }
  });

  const openLiveAwards = () => {
    if (liveLocked) {
      toast('LIVE発表中は構成・データを変更できません');
    }
    if (awards.open({ mode: 'live' })) {
      toast('LIVE発表を開始（開始時点で順位を確定）');
    }
  };
  const openDemoAwards = () => {
    if (awards.open({ mode: 'demo', test: true })) {
      toast('DEMO開始（架空30人・本番データは変更しません）');
    }
  };
  const openRehearsal = () => {
    if (awards.open({ mode: 'rehearsal' })) {
      toast('REHEARSAL開始（実データ読取専用・書換えなし）');
    }
  };
  $('awardsOpenBtn').addEventListener('click', openLiveAwards);
  $('awardsOpenBtn2').addEventListener('click', openLiveAwards);
  $('awardsTestBtn').addEventListener('click', openDemoAwards);
  $('awardsDemoBtn2')?.addEventListener('click', openDemoAwards);
  $('awardsRehearsalBtn')?.addEventListener('click', openRehearsal);
  $('awardsRehearsalBtn2')?.addEventListener('click', openRehearsal);
  $('awardsVenueBtn')?.addEventListener('click', () => {
    awards.openVenueWindow();
  });
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

bind();
renderAll();
registerSW();

// Expose for console/tests
window.__prysmAwards = {
  parseVoiceText,
  validateEntry,
  withRanks,
  getEntries: () => entries
};
