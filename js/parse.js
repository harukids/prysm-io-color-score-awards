/** Parse Japanese dictation / typed "name + score" without paid AI APIs. */

export function parseVoiceText(raw) {
  const v = String(raw || '').normalize('NFKC').trim();
  if (!v) return { ok: false, error: '音声テキストが空です。' };

  const patterns = [
    /^(.*?)[\s、,，:：]+(\d[\d,]*)\s*(?:点|てん)?[。．.]?$/,
    /^(.+?)(?:は|が)\s*(\d[\d,]*)\s*(?:点|てん)?[。．.]?$/,
    /^(\d[\d,]*)\s*(?:点|てん)?[\s、,，:：]+(.+)$/
  ];

  for (let i = 0; i < patterns.length; i++) {
    const m = v.match(patterns[i]);
    if (!m) continue;
    let name;
    let scoreRaw;
    if (i === 2) {
      scoreRaw = m[1];
      name = m[2];
    } else {
      name = m[1];
      scoreRaw = m[2];
    }
    name = name.trim().replace(/[。．.]+$/, '');
    const score = Number(String(scoreRaw).replaceAll(',', ''));
    if (!name) return { ok: false, error: '名前を読み取れませんでした。' };
    if (!Number.isInteger(score) || score < 0 || score > 1200) {
      return { ok: false, error: 'スコアは 0〜1200 の整数にしてください。' };
    }
    return { ok: true, name, score };
  }

  return { ok: false, error: '「名前、840」の形式で入力してください。' };
}

export function validateEntry(name, scoreRaw) {
  const n = String(name || '').trim();
  if (!n) return { ok: false, error: '氏名を入力してください。' };
  if (scoreRaw === '' || scoreRaw === null || scoreRaw === undefined) {
    return { ok: false, error: 'カラースコアを入力してください。' };
  }
  const s = Number(scoreRaw);
  if (!Number.isInteger(s) || s < 0 || s > 1200) {
    return { ok: false, error: 'スコアは 0〜1200 の整数です。' };
  }
  return { ok: true, name: n, score: s };
}
