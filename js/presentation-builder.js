/**
 * Presentation composition builder UI (Phase 1).
 * DnD + up/down, fold details, preview, reset, save/restore.
 */
import {
  SLIDE_CATALOG,
  clampBestCount,
  clampWorstCount,
  defaultPresentationConfig,
  enabledPlayableSlides,
  loadPresentationConfig,
  normalizeOrder,
  normalizePresentationConfig,
  resetPresentationConfig,
  savePresentationConfig,
  worstRevealOrder,
  bestRevealOrder
} from './presentation-config.js';

/**
 * @param {{ root: HTMLElement, onChange?: (cfg: object) => void }} opts
 */
export function createPresentationBuilder({ root, onChange }) {
  let cfg = loadPresentationConfig();
  let dragUid = null;

  const listEl = root.querySelector('[data-pb-list]');
  const previewEl = root.querySelector('[data-pb-preview]');
  const statusEl = root.querySelector('[data-pb-status]');

  function emit() {
    if (typeof onChange === 'function') onChange(cfg);
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg || '';
  }

  function renderPreview() {
    if (!previewEl) return;
    const playable = enabledPlayableSlides(cfg);
    if (!playable.length) {
      previewEl.innerHTML = '<p class="pb-preview-empty">有効なスライドがありません</p>';
      return;
    }
    const items = playable.map((s, i) => {
      const cat = SLIDE_CATALOG[s.type];
      let detail = '';
      if (s.type === 'worst') {
        const order = worstRevealOrder(s.settings.count, s.settings.order);
        detail = `${s.settings.count}人 · ${s.settings.order === 'countup' ? 'CU' : 'CD'} ${order.join('→')}`;
      } else if (s.type === 'best') {
        const order = bestRevealOrder(s.settings.count, s.settings.order);
        detail = `${s.settings.count}人 · ${s.settings.order === 'countup' ? 'CU' : 'CD'} ${order.map((r) => `${r}位`).join('→')}`;
      } else if (s.type === 'overview' || s.type === 'distribution' || s.type === 'finalResults' || s.type === 'winners') {
        detail = s.settings.revealMode === 'all' ? '一括' : '段階';
      } else if (s.type === 'opening' || s.type === 'ending') {
        detail = String(s.settings.mainTitle || cat.label);
      }
      return `<li><span class="pb-num">${i + 1}</span><strong>${cat?.label || s.type}</strong><span class="pb-detail">${detail}</span></li>`;
    });
    previewEl.innerHTML = `<ol class="pb-preview-list">${items.join('')}</ol>`;
  }

  function detailsHtml(slide) {
    const t = slide.type;
    const s = slide.settings || {};
    if (t === 'opening' || t === 'ending') {
      const fields =
        t === 'opening'
          ? [
              ['mainTitle', 'メインタイトル'],
              ['subTitle', 'サブタイトル'],
              ['eventName', 'イベント名'],
              ['date', '開催日'],
              ['organizer', '主催者']
            ]
          : [
              ['mainTitle', 'メインタイトル'],
              ['subTitle', 'サブタイトル'],
              ['thankYou', 'Thank you 文言'],
              ['eventName', 'イベント名'],
              ['date', '開催日']
            ];
      return fields
        .map(
          ([key, label]) =>
            `<label class="pb-field">${label}<input data-pb-field="${key}" type="text" value="${escapeAttr(s[key] || '')}" /></label>`
        )
        .join('');
    }
    if (t === 'worst') {
      return `
        <label class="pb-field">人数
          <select data-pb-field="count">
            ${[1, 2, 3].map((n) => `<option value="${n}" ${clampWorstCount(s.count) === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <label class="pb-field">発表順
          <select data-pb-field="order">
            <option value="countdown" ${normalizeOrder(s.order) === 'countdown' ? 'selected' : ''}>カウントダウン（${s.count || 3}→…→1）</option>
            <option value="countup" ${normalizeOrder(s.order) === 'countup' ? 'selected' : ''}>カウントアップ（1→…）</option>
          </select>
        </label>
        <p class="pb-hint">WORST 1 = 最低スコア。氏名は一切表示しません。</p>`;
    }
    if (t === 'best') {
      return `
        <label class="pb-field">人数
          <select data-pb-field="count">
            ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${clampBestCount(s.count) === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <label class="pb-field">発表順
          <select data-pb-field="order">
            <option value="countdown" ${normalizeOrder(s.order) === 'countdown' ? 'selected' : ''}>カウントダウン（上位を後に）</option>
            <option value="countup" ${normalizeOrder(s.order) === 'countup' ? 'selected' : ''}>カウントアップ（1位から・Finale後も継続可）</option>
          </select>
        </label>`;
    }
    if (t === 'overview') {
      return `
        ${boolField('showCount', '測定人数', s.showCount !== false)}
        ${boolField('showAvg', '平均', s.showAvg !== false)}
        ${boolField('showMedian', '中央値', s.showMedian !== false)}
        ${revealField(s.revealMode, 'staged')}
        <p class="pb-hint">最高・最低・プラチナ・氏名は表示しません（ネタバレ禁止）。</p>`;
    }
    if (t === 'winners') {
      return `
        ${boolField('showPlatinum', 'プラチナ表示', s.showPlatinum !== false)}
        ${revealField(s.revealMode, 'all')}
        <p class="pb-hint">BEST の人数設定に連動します。BEST 無効時は一覧が空になります。BEST より前に置くとネタバレ警告が出ます。</p>`;
    }
    if (t === 'distribution') {
      return `
        ${boolField('showCounts', '人数', s.showCounts !== false)}
        ${boolField('showPct', '割合 %', s.showPct !== false)}
        ${boolField('showChart', 'バー表示', s.showChart !== false)}
        ${boolField('showPlatinum', 'プラチナ人数（PURPLE内）', s.showPlatinum !== false)}
        ${boolField('noteRounding', '%丸め注記', s.noteRounding !== false)}
        ${revealField(s.revealMode, 'staged')}
        <p class="pb-hint">PLATINUM は PURPLE（750–1200）内の内数。二重計上しません。</p>`;
    }
    if (t === 'finalResults') {
      return `
        ${boolField('showMax', '最高', s.showMax !== false)}
        ${boolField('showMin', '最低', s.showMin !== false)}
        ${boolField('showPlatinum', 'プラチナ人数', s.showPlatinum !== false)}
        ${boolField('showCount', '測定人数', !!s.showCount)}
        ${boolField('showAvg', '平均', !!s.showAvg)}
        ${boolField('showMedian', '中央値', !!s.showMedian)}
        ${boolField('showRange', '差（最高−最低）', !!s.showRange)}
        ${boolField('showPct', 'カラー割合', !!s.showPct)}
        ${revealField(s.revealMode, 'staged')}`;
    }
    const cat = SLIDE_CATALOG[t];
    if (cat?.placeholder) {
      return `<p class="pb-hint">Phase ${cat.phase} 予定（プレースホルダ）。ONにしても再生スキップします。</p>`;
    }
    return '';
  }

  function boolField(key, label, on) {
    return `<label class="pb-field check"><input data-pb-field="${key}" type="checkbox" ${on ? 'checked' : ''}/> ${label}</label>`;
  }

  function revealField(mode, fallback) {
    const m = mode === 'all' || mode === 'staged' ? mode : fallback;
    return `<label class="pb-field">表示
      <select data-pb-field="revealMode">
        <option value="staged" ${m === 'staged' ? 'selected' : ''}>段階表示</option>
        <option value="all" ${m === 'all' ? 'selected' : ''}>一括表示</option>
      </select>
    </label>`;
  }

  function renderList() {
    if (!listEl) return;
    listEl.innerHTML = '';
    cfg.slides.forEach((slide, idx) => {
      const cat = SLIDE_CATALOG[slide.type] || { label: slide.type };
      const li = document.createElement('li');
      li.className = 'pb-item' + (slide.enabled ? '' : ' is-off') + (cat.placeholder ? ' is-placeholder' : '');
      li.draggable = true;
      li.dataset.uid = slide.uid;
      li.innerHTML = `
        <div class="pb-row">
          <span class="pb-handle" title="ドラッグで並べ替え" aria-hidden="true">⋮⋮</span>
          <label class="pb-enable"><input type="checkbox" data-pb-enable ${slide.enabled ? 'checked' : ''} /> <span>${cat.label}</span></label>
          <div class="pb-move">
            <button type="button" data-pb-up title="上へ" ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" data-pb-down title="下へ" ${idx === cfg.slides.length - 1 ? 'disabled' : ''}>▼</button>
          </div>
          <button type="button" class="pb-fold" data-pb-fold aria-expanded="false">詳細</button>
        </div>
        <div class="pb-details" hidden>${detailsHtml(slide)}</div>`;
      listEl.appendChild(li);
    });
    renderPreview();
  }

  function moveSlide(uid, dir) {
    const i = cfg.slides.findIndex((s) => s.uid === uid);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cfg.slides.length) return;
    const tmp = cfg.slides[i];
    cfg.slides[i] = cfg.slides[j];
    cfg.slides[j] = tmp;
    cfg = normalizePresentationConfig(cfg);
    renderList();
    emit();
  }

  function bind() {
    listEl?.addEventListener('click', (e) => {
      const t = e.target;
      const item = t.closest?.('.pb-item');
      if (!item) return;
      const uid = item.dataset.uid;
      const slide = cfg.slides.find((s) => s.uid === uid);
      if (!slide) return;

      if (t.matches('[data-pb-up]')) {
        moveSlide(uid, -1);
        return;
      }
      if (t.matches('[data-pb-down]')) {
        moveSlide(uid, 1);
        return;
      }
      if (t.matches('[data-pb-fold]')) {
        const details = item.querySelector('.pb-details');
        const open = details.hidden;
        details.hidden = !open;
        t.setAttribute('aria-expanded', open ? 'true' : 'false');
        t.textContent = open ? '閉じる' : '詳細';
      }
    });

    listEl?.addEventListener('change', (e) => {
      const t = e.target;
      const item = t.closest?.('.pb-item');
      if (!item) return;
      const slide = cfg.slides.find((s) => s.uid === item.dataset.uid);
      if (!slide) return;
      if (t.matches('[data-pb-enable]')) {
        slide.enabled = !!t.checked;
        cfg = normalizePresentationConfig(cfg);
        renderList();
        emit();
        return;
      }
      if (t.matches('[data-pb-field]')) {
        const key = t.getAttribute('data-pb-field');
        let val;
        if (t.type === 'checkbox') val = !!t.checked;
        else if (key === 'count') val = Number(t.value);
        else val = t.value;
        slide.settings = { ...slide.settings, [key]: val };
        cfg = normalizePresentationConfig(cfg);
        renderPreview();
        emit();
      }
    });

    listEl?.addEventListener('dragstart', (e) => {
      const item = e.target.closest?.('.pb-item');
      if (!item) return;
      dragUid = item.dataset.uid;
      item.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    listEl?.addEventListener('dragend', (e) => {
      e.target.closest?.('.pb-item')?.classList.remove('is-dragging');
      dragUid = null;
    });
    listEl?.addEventListener('dragover', (e) => {
      e.preventDefault();
      const over = e.target.closest?.('.pb-item');
      if (!over || !dragUid || over.dataset.uid === dragUid) return;
      const from = cfg.slides.findIndex((s) => s.uid === dragUid);
      const to = cfg.slides.findIndex((s) => s.uid === over.dataset.uid);
      if (from < 0 || to < 0 || from === to) return;
      const [moved] = cfg.slides.splice(from, 1);
      cfg.slides.splice(to, 0, moved);
      dragUid = moved.uid;
      cfg = normalizePresentationConfig(cfg);
      renderList();
      emit();
    });

    root.querySelector('[data-pb-save]')?.addEventListener('click', () => {
      cfg = savePresentationConfig(cfg);
      setStatus('構成を保存しました');
      emit();
    });
    root.querySelector('[data-pb-reset]')?.addEventListener('click', () => {
      if (!confirm('構成を初期設定に戻しますか？（測定データは消えません）')) return;
      cfg = resetPresentationConfig();
      renderList();
      setStatus('初期構成に戻しました');
      emit();
    });
    root.querySelector('[data-pb-reload]')?.addEventListener('click', () => {
      cfg = loadPresentationConfig();
      renderList();
      setStatus('保存済み構成を読み込みました');
      emit();
    });
  }

  bind();
  renderList();
  emit();

  return {
    getConfig: () => normalizePresentationConfig(cfg),
    setConfig: (next) => {
      cfg = normalizePresentationConfig(next);
      renderList();
      emit();
    },
    refresh: () => {
      cfg = loadPresentationConfig();
      renderList();
    }
  };
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

export { defaultPresentationConfig, loadPresentationConfig, savePresentationConfig };
