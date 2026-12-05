/**
 * Presentation composition builder UI (Phase 1–3).
 * DnD + up/down, custom slides, presets, save/restore/reset (measurement untouched).
 */
import {
  SLIDE_CATALOG,
  TEXT_TEMPLATES,
  applyTextTemplate,
  clampBestCount,
  clampWorstCount,
  createCustomSlide,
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
import { getImageObjectUrl, saveImageBlob, deleteImage } from './media-store.js';
import {
  applyPresetConfig,
  deleteNamedPreset,
  listAllPresets,
  saveNamedPreset
} from './presentation-presets.js';
import {
  clearPresentationProgress,
  collectImageIdsFromConfig
} from './presentation-storage.js';

/**
 * @param {{ root: HTMLElement, onChange?: (cfg: object) => void }} opts
 */
export function createPresentationBuilder({ root, onChange }) {
  let cfg = loadPresentationConfig();
  let dragUid = null;
  const thumbUrls = new Map();

  const listEl = root.querySelector('[data-pb-list]');
  const previewEl = root.querySelector('[data-pb-preview]');
  const statusEl = root.querySelector('[data-pb-status]');
  const presetSelect = root.querySelector('[data-pb-preset-select]');

  function emit() {
    if (typeof onChange === 'function') onChange(cfg);
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg || '';
  }

  function revokeThumbs() {
    for (const url of thumbUrls.values()) URL.revokeObjectURL(url);
    thumbUrls.clear();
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
      } else if (s.type === 'customImage') {
        detail = s.settings.imageId ? s.settings.label || '画像あり' : '画像未設定';
      } else if (s.type === 'customText') {
        detail = String(s.settings.title || s.settings.template || 'テキスト');
      } else if (s.type === 'opening' || s.type === 'ending') {
        detail = String(s.settings.mainTitle || cat.label);
      }
      return `<li><span class="pb-num">${i + 1}</span><strong>${cat?.label || s.type}</strong><span class="pb-detail">${escapeAttr(detail)}</span></li>`;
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
            <option value="countdown" ${normalizeOrder(s.order) === 'countdown' ? 'selected' : ''}>カウントダウン</option>
            <option value="countup" ${normalizeOrder(s.order) === 'countup' ? 'selected' : ''}>カウントアップ</option>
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
            <option value="countdown" ${normalizeOrder(s.order) === 'countdown' ? 'selected' : ''}>カウントダウン</option>
            <option value="countup" ${normalizeOrder(s.order) === 'countup' ? 'selected' : ''}>カウントアップ</option>
          </select>
        </label>`;
    }
    if (t === 'overview') {
      return `
        ${boolField('showCount', '測定人数', s.showCount !== false)}
        ${boolField('showAvg', '平均', s.showAvg !== false)}
        ${boolField('showMedian', '中央値', s.showMedian !== false)}
        ${revealField(s.revealMode, 'staged')}
        <p class="pb-hint">最高・最低・プラチナ・氏名は表示しません。</p>`;
    }
    if (t === 'winners') {
      return `
        ${boolField('showPlatinum', 'プラチナ表示', s.showPlatinum !== false)}
        ${revealField(s.revealMode, 'all')}
        <p class="pb-hint">BEST 連動。BEST より前だとネタバレ警告。</p>`;
    }
    if (t === 'distribution') {
      return `
        ${boolField('showCounts', '人数', s.showCounts !== false)}
        ${boolField('showPct', '割合 %', s.showPct !== false)}
        ${boolField('showChart', 'バー表示', s.showChart !== false)}
        ${boolField('showPlatinum', 'プラチナ人数（PURPLE内）', s.showPlatinum !== false)}
        ${boolField('noteRounding', '%丸め注記', s.noteRounding !== false)}
        ${revealField(s.revealMode, 'staged')}`;
    }
    if (t === 'finalResults') {
      return `
        ${boolField('showMax', '最高', s.showMax !== false)}
        ${boolField('showMin', '最低', s.showMin !== false)}
        ${boolField('showPlatinum', 'プラチナ人数', s.showPlatinum !== false)}
        ${boolField('showCount', '測定人数', !!s.showCount)}
        ${boolField('showAvg', '平均', !!s.showAvg)}
        ${boolField('showMedian', '中央値', !!s.showMedian)}
        ${boolField('showRange', '差', !!s.showRange)}
        ${boolField('showPct', 'カラー割合', !!s.showPct)}
        ${revealField(s.revealMode, 'staged')}`;
    }
    if (t === 'customImage') {
      return `
        <label class="pb-field">ラベル（任意）<input data-pb-field="label" type="text" value="${escapeAttr(s.label || '')}" /></label>
        <label class="pb-field">画像（PNG / JPEG / WebP）
          <input data-pb-image type="file" accept="image/png,image/jpeg,image/webp" />
        </label>
        <p class="pb-hint">16:9 推奨。他比率は全体が収まるよう表示（伸ばし・切り取りなし）。IndexedDB 保存。</p>
        <div class="pb-thumb" data-pb-thumb>${s.imageId ? '読込中…' : '未設定'}</div>
        <button type="button" class="pb-fold" data-pb-clear-image ${s.imageId ? '' : 'disabled'}>画像をクリア</button>`;
    }
    if (t === 'customText') {
      const opts = Object.values(TEXT_TEMPLATES)
        .map((x) => `<option value="${x.id}" ${s.template === x.id ? 'selected' : ''}>${x.label}</option>`)
        .join('');
      return `
        <label class="pb-field">テンプレート
          <select data-pb-template>${opts}</select>
        </label>
        <label class="pb-field">タイトル<input data-pb-field="title" type="text" value="${escapeAttr(s.title || '')}" /></label>
        <label class="pb-field">サブタイトル<input data-pb-field="subTitle" type="text" value="${escapeAttr(s.subTitle || '')}" /></label>
        <label class="pb-field">本文<textarea data-pb-field="body" rows="3">${escapeAttr(s.body || '')}</textarea></label>
        <p class="pb-hint">未入力の項目は会場に出しません。</p>`;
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

  async function fillThumbs() {
    const nodes = listEl?.querySelectorAll('[data-pb-thumb]') || [];
    for (const el of nodes) {
      const item = el.closest('.pb-item');
      const slide = cfg.slides.find((s) => s.uid === item?.dataset.uid);
      const id = slide?.settings?.imageId;
      if (!id) {
        el.textContent = '未設定';
        continue;
      }
      try {
        let url = thumbUrls.get(id);
        if (!url) {
          url = await getImageObjectUrl(id);
          if (url) thumbUrls.set(id, url);
        }
        if (url) el.innerHTML = `<img src="${url}" alt="" />`;
        else el.textContent = '画像なし';
      } catch {
        el.textContent = '読込失敗';
      }
    }
  }

  function renderPresetSelect() {
    if (!presetSelect) return;
    const presets = listAllPresets();
    const cur = presetSelect.value;
    presetSelect.innerHTML =
      `<option value="">プリセットを選択…</option>` +
      presets
        .map(
          (p) =>
            `<option value="${escapeAttr(p.id)}">${escapeAttr(p.name)}${p.builtin ? '（初期）' : ''}</option>`
        )
        .join('');
    if ([...presetSelect.options].some((o) => o.value === cur)) presetSelect.value = cur;
  }

  function renderList() {
    if (!listEl) return;
    listEl.innerHTML = '';
    cfg.slides.forEach((slide, idx) => {
      const cat = SLIDE_CATALOG[slide.type] || { label: slide.type };
      const removable = slide.type === 'customImage' || slide.type === 'customText';
      const li = document.createElement('li');
      li.className = 'pb-item' + (slide.enabled ? '' : ' is-off');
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
          ${removable ? '<button type="button" class="pb-fold danger" data-pb-remove>削除</button>' : ''}
        </div>
        <div class="pb-details" hidden>${detailsHtml(slide)}</div>`;
      listEl.appendChild(li);
    });
    renderPreview();
    renderPresetSelect();
    fillThumbs();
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
    listEl?.addEventListener('click', async (e) => {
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
        if (open) fillThumbs();
        return;
      }
      if (t.matches('[data-pb-remove]')) {
        if (!confirm('このオリジナルスライドを削除しますか？')) return;
        const imgId = slide.settings?.imageId;
        cfg.slides = cfg.slides.filter((s) => s.uid !== uid);
        cfg = normalizePresentationConfig(cfg);
        if (imgId && !collectImageIdsFromConfig(cfg).includes(imgId)) {
          try {
            await deleteImage(imgId);
          } catch {
            /* ignore */
          }
        }
        renderList();
        emit();
        setStatus('スライドを削除しました');
        return;
      }
      if (t.matches('[data-pb-clear-image]')) {
        const imgId = slide.settings?.imageId;
        slide.settings = { ...slide.settings, imageId: '' };
        cfg = normalizePresentationConfig(cfg);
        if (imgId && !collectImageIdsFromConfig(cfg).includes(imgId)) {
          try {
            await deleteImage(imgId);
          } catch {
            /* ignore */
          }
        }
        renderList();
        emit();
      }
    });

    listEl?.addEventListener('change', async (e) => {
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
      if (t.matches('[data-pb-template]')) {
        slide.settings = { ...slide.settings, ...applyTextTemplate(t.value) };
        cfg = normalizePresentationConfig(cfg);
        renderList();
        // re-open details
        const li = listEl.querySelector(`[data-uid="${slide.uid}"]`);
        const details = li?.querySelector('.pb-details');
        const fold = li?.querySelector('[data-pb-fold]');
        if (details) details.hidden = false;
        if (fold) {
          fold.textContent = '閉じる';
          fold.setAttribute('aria-expanded', 'true');
        }
        emit();
        return;
      }
      if (t.matches('[data-pb-image]')) {
        const file = t.files?.[0];
        if (!file) return;
        try {
          const saved = await saveImageBlob(file, { name: file.name });
          const prev = slide.settings?.imageId;
          slide.settings = { ...slide.settings, imageId: saved.id, label: slide.settings.label || file.name };
          cfg = normalizePresentationConfig(cfg);
          if (prev && prev !== saved.id && !collectImageIdsFromConfig(cfg).includes(prev)) {
            await deleteImage(prev).catch(() => {});
          }
          setStatus('画像を IndexedDB に保存しました');
          renderList();
          emit();
        } catch (err) {
          setStatus(err?.message || '画像の保存に失敗しました');
        }
        t.value = '';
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

    function insertCustomBeforeEnding(slide) {
      const endingIdx = cfg.slides.findIndex((s) => s.type === 'ending');
      if (endingIdx >= 0) cfg.slides.splice(endingIdx, 0, slide);
      else cfg.slides.push(slide);
    }

    root.querySelector('[data-pb-add-image]')?.addEventListener('click', () => {
      insertCustomBeforeEnding(createCustomSlide('customImage'));
      cfg = normalizePresentationConfig(cfg);
      renderList();
      emit();
      setStatus('CUSTOM IMAGE を追加しました（ENDING の前）');
    });
    root.querySelector('[data-pb-add-text]')?.addEventListener('click', () => {
      insertCustomBeforeEnding(createCustomSlide('customText'));
      cfg = normalizePresentationConfig(cfg);
      renderList();
      emit();
      setStatus('CUSTOM TEXT を追加しました（ENDING の前）');
    });

    root.querySelector('[data-pb-save]')?.addEventListener('click', () => {
      cfg = savePresentationConfig(cfg);
      setStatus('構成を保存しました（測定データはそのまま）');
      emit();
    });
    root.querySelector('[data-pb-reset]')?.addEventListener('click', () => {
      if (!confirm('構成を初期設定に戻しますか？（測定データ・画像ライブラリは消えません）')) return;
      cfg = resetPresentationConfig();
      clearPresentationProgress();
      renderList();
      setStatus('初期構成に戻しました（測定結果は保持）');
      emit();
    });
    root.querySelector('[data-pb-reload]')?.addEventListener('click', () => {
      cfg = loadPresentationConfig();
      renderList();
      setStatus('保存済み構成を読み込みました');
      emit();
    });

    root.querySelector('[data-pb-preset-apply]')?.addEventListener('click', () => {
      const id = presetSelect?.value;
      if (!id) {
        setStatus('プリセットを選んでください');
        return;
      }
      if (!confirm('選択したプリセットで構成を置き換えますか？（測定データは消えません）')) return;
      try {
        cfg = applyPresetConfig(id);
        savePresentationConfig(cfg);
        clearPresentationProgress();
        renderList();
        setStatus(`プリセット「${listAllPresets().find((p) => p.id === id)?.name || id}」を適用しました`);
        emit();
      } catch (err) {
        setStatus(err?.message || 'プリセット適用に失敗しました');
      }
    });

    root.querySelector('[data-pb-preset-save]')?.addEventListener('click', () => {
      const name = prompt('プリセット名を入力してください');
      if (name == null) return;
      try {
        const item = saveNamedPreset(name, cfg);
        renderPresetSelect();
        if (presetSelect) presetSelect.value = item.id;
        setStatus(`プリセット「${item.name}」を保存しました（個人情報なし）`);
      } catch (err) {
        setStatus(err?.message || '保存に失敗しました');
      }
    });

    root.querySelector('[data-pb-preset-delete]')?.addEventListener('click', () => {
      const id = presetSelect?.value;
      if (!id || String(id).startsWith('builtin-')) {
        setStatus('ユーザー保存のプリセットのみ削除できます');
        return;
      }
      if (!confirm('このプリセットを削除しますか？')) return;
      deleteNamedPreset(id);
      renderPresetSelect();
      setStatus('プリセットを削除しました');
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
    },
    dispose: () => revokeThumbs()
  };
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

export { defaultPresentationConfig, loadPresentationConfig, savePresentationConfig };
