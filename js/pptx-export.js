import {
  COLOR_HEX,
  COLOR_LABELS,
  GLOBAL_PCT,
  withRanks,
  fifthBoundaryTie,
  isPlatinum,
  bandIndex
} from './ranking.js';

/**
 * Build 16:9 PPTX for Keynote / PowerPoint.
 * Lowest-3 slides never include names (no notes/metadata).
 */
export async function exportPresentation({ entries, eventName, date, mode, consent }) {
  if (typeof PptxGenJS === 'undefined') {
    throw new Error('PptxGenJS が読み込まれていません。');
  }
  const ranked = withRanks(entries);
  if (ranked.length < 8) {
    throw new Error('上位5名と下位3名が重ならないよう、8名以上登録してください。');
  }
  if (!consent) {
    throw new Error('上位氏名の公開了承を確認してから出力してください。');
  }
  if (fifthBoundaryTie(ranked)) {
    throw new Error(
      '5位の境界が同点です。表彰対象を運営者で決めてから出力してください（自動選定しません）。'
    );
  }

  const p = new PptxGenJS();
  p.defineLayout({ name: 'LAYOUT_16x9', width: 13.333, height: 7.5 });
  p.layout = 'LAYOUT_16x9';
  p.author = 'Event organizer';
  p.title = eventName || 'PRYSM iO COLOR SCORE AWARDS';
  p.subject = 'Color score awards (unofficial event ops)';
  // Avoid embedding participant lists in package core props beyond slides we control
  const sh = p.ShapeType;
  const hex = COLOR_HEX.map((c) => c.replace('#', ''));

  function text(slide, t, x, y, w, h, size = 24, color = 'FFFFFF', extra = {}) {
    slide.addText(String(t), {
      x,
      y,
      w,
      h,
      fontFace: 'Hiragino Sans',
      fontSize: size,
      color,
      margin: 0,
      align: 'center',
      valign: 'middle',
      ...extra
    });
  }

  function decorate(slide) {
    slide.background = { color: '070B14' };
    hex.forEach((c, i) => {
      slide.addShape(sh.rect, {
        x: (13.333 / 6) * i,
        y: 0,
        w: 13.333 / 6,
        h: 0.06,
        line: { color: c, transparency: 100 },
        fill: { color: c }
      });
    });
  }

  function slide(title) {
    const s = p.addSlide();
    decorate(s);
    text(s, 'PRYSM iO  /  COLOR SCORE AWARDS', 0.6, 0.28, 12.1, 0.32, 12, '8FA3B5');
    text(s, title, 0.6, 0.85, 12.1, 0.7, 30, 'F5F7FA');
    text(s, date || '', 0.5, 7.05, 12.3, 0.28, 12, '8FA3B5');
    return s;
  }

  function scoreSlide(title, person, showName) {
    const s = slide(title);
    const c = hex[bandIndex(person.score)];
    s.addShape(sh.ellipse, {
      x: 5.15,
      y: 2.0,
      w: 3.03,
      h: 3.03,
      line: { color: c, width: 5 },
      fill: { color: '0F1826' }
    });
    text(s, person.score, 5.2, 2.7, 2.93, 1.15, 60);
    text(
      s,
      isPlatinum(person.score) ? 'PLATINUM MEDALLION' : COLOR_LABELS[bandIndex(person.score)],
      3.5,
      4.25,
      6.33,
      0.4,
      18,
      c
    );
    if (showName) text(s, `${person.name} 様`, 0.6, 5.45, 12.1, 0.8, 36);
    return s;
  }

  // Title
  let s = slide(eventName || 'PRYSM iO COLOR SCORE AWARDS');
  text(s, 'RESULTS', 1, 3.1, 11.33, 0.9, 48, 'D9F8EF');

  // Summary
  const avg = ranked.reduce((t, x) => t + x.score, 0) / ranked.length;
  s = slide('本日の測定結果');
  text(s, `${ranked.length} 名`, 0.8, 2.3, 5.7, 1.8, 60);
  text(s, avg.toFixed(1), 6.8, 2.3, 5.7, 1.8, 60);
  text(s, '測定人数', 0.8, 4.4, 5.7, 0.5, 18, '8FA3B5');
  text(s, '平均カラースコア', 6.8, 4.4, 5.7, 0.5, 18, '8FA3B5');

  // Global vs Today
  s = slide('GLOBAL vs TODAY');
  COLOR_LABELS.forEach((l, i) => {
    const y = 1.9 + i * 0.72;
    const n = ranked.filter((x) => bandIndex(x.score) === i).length;
    const v = (n / ranked.length) * 100;
    text(s, l, 0.5, y, 1.6, 0.5, 16, hex[i], { align: 'left' });
    s.addShape(sh.rect, {
      x: 2.3,
      y,
      w: Math.max(0.05, GLOBAL_PCT[i] * 0.14),
      h: 0.2,
      line: { transparency: 100 },
      fill: { color: '5A6B7C' }
    });
    s.addShape(sh.rect, {
      x: 2.3,
      y: y + 0.26,
      w: Math.max(0.05, v * 0.14),
      h: 0.22,
      line: { transparency: 100 },
      fill: { color: hex[i] }
    });
    text(s, `${GLOBAL_PCT[i]}% / ${v.toFixed(1)}%（${n}人）`, 9.3, y, 3.6, 0.5, 14, 'C5D0DA', {
      align: 'left'
    });
  });
  text(
    s,
    '灰色：GLOBAL　カラー：TODAY　｜　出典：2026年1〜4月・約180万スキャン・2.0アルゴリズム（世界人口比ではない）',
    0.5,
    6.4,
    12.3,
    0.4,
    11,
    '8FA3B5'
  );

  // Lowest 3 — scores only, no names, no notes
  s = slide('本日の下位3スコア');
  ranked
    .slice(-3)
    .reverse()
    .forEach((x, i) => {
      text(s, x.score, 0.8 + i * 4.2, 2.7, 3.9, 1.8, 56, hex[bandIndex(x.score)]);
    });
  text(s, '氏名非公開', 1, 5.3, 11.3, 0.5, 18, '8FA3B5');

  // TOP 5 awards
  slide('TOP 5 AWARDS');
  const top = ranked.filter((x) => x.rank <= 5);
  // Present from 5th to 1st visually using first five rows after sort (competition rank)
  for (let i = 4; i >= 0; i--) {
    const person = ranked[i];
    const title = `第 ${person.rank} 位`;
    if (mode === 'ceremony') {
      const teaser = slide(title);
      text(teaser, 'COLOR SCORE', 1, 3.1, 11.3, 0.9, 42, 'D9F8EF');
      scoreSlide(title, person, false);
    }
    scoreSlide(title, person, true);
  }

  s = slide('TOP 5 / 受賞者');
  top.forEach((x, i) => {
    text(s, `${x.rank} 位`, 0.8, 2.0 + i * 0.85, 2, 0.6, 22, 'D9F8EF', { align: 'left' });
    text(s, x.name, 3.0, 2.0 + i * 0.85, 6, 0.6, 24, 'FFFFFF', { align: 'left' });
    text(s, x.score, 9.3, 2.0 + i * 0.85, 3, 0.6, 28, hex[bandIndex(x.score)]);
  });

  const platinum = ranked.filter((x) => isPlatinum(x.score));
  if (platinum.length) {
    s = slide('PLATINUM ACHIEVEMENT');
    text(s, `${platinum.length} 名`, 1, 2.6, 11.3, 1.6, 64, 'D9F8EF');
    text(s, '1,000–1,200 / 特別な輝き（パープル内）', 1, 4.8, 11.3, 0.6, 22, 'A675FF');
  }

  s = slide('CONGRATULATIONS!');
  text(s, 'ご参加ありがとうございました', 1, 3.1, 11.3, 0.9, 30);

  const safeDate = (date || 'event').replaceAll('/', '-');
  await p.writeFile({ fileName: `PRYSM-iO-Awards-${safeDate}.pptx` });
  return { slides: p.slides?.length || null };
}
