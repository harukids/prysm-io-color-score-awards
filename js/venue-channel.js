/**
 * Operator ↔ venue BroadcastChannel bridge.
 * Venue receives only permitted, already-revealed information.
 * Never includes DEMO/REHEARSAL mode banners or unrevealed names.
 */

export const VENUE_CHANNEL_NAME = 'prysm-awards-venue-v1';

export function createVenuePublisher() {
  let channel = null;
  try {
    if (typeof BroadcastChannel === 'function') {
      channel = new BroadcastChannel(VENUE_CHANNEL_NAME);
    }
  } catch {
    channel = null;
  }

  function publish(state) {
    if (!channel) return false;
    try {
      channel.postMessage({
        v: 1,
        kind: 'state',
        at: Date.now(),
        state: state || { type: 'idle' }
      });
      return true;
    } catch {
      return false;
    }
  }

  function ping() {
    if (!channel) return false;
    try {
      channel.postMessage({ v: 1, kind: 'ping', at: Date.now() });
      return true;
    } catch {
      return false;
    }
  }

  function close() {
    try {
      channel?.close();
    } catch {
      /* ignore */
    }
    channel = null;
  }

  return { publish, ping, close, supported: !!channel };
}

export function createVenueSubscriber(onMessage) {
  let channel = null;
  try {
    if (typeof BroadcastChannel === 'function') {
      channel = new BroadcastChannel(VENUE_CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (typeof onMessage === 'function') onMessage(ev.data);
      };
    }
  } catch {
    channel = null;
  }
  return {
    supported: !!channel,
    close() {
      try {
        channel?.close();
      } catch {
        /* ignore */
      }
      channel = null;
    }
  };
}

/**
 * Build a venue-safe view from operator ceremony state.
 * Strips names unless explicitly permitted for the current view.
 */
export function buildVenueSafeState({
  item,
  step,
  soloAnon,
  lampsOn = 0,
  finale = false
}) {
  if (soloAnon) {
    return buildWorstVenueState(soloAnon, soloAnon.step);
  }
  if (!item) return { type: 'idle' };

  if (item.kind === 'opening' || item.kind === 'ending') {
    const s = item.settings || {};
    return {
      type: item.kind,
      mainTitle: s.mainTitle || '',
      subTitle: s.subTitle || '',
      thankYou: item.kind === 'ending' ? s.thankYou || 'Thank you' : '',
      eventName: s.eventName || '',
      date: s.date || '',
      organizer: s.organizer || ''
    };
  }

  if (item.kind === 'anon') {
    return buildWorstVenueState(item, step);
  }

  if (item.kind === 'top') {
    // Only send what has been revealed on operator screen
    return {
      type: 'best',
      rank: item.rank,
      showEmblem: step >= 1,
      showScore: step >= 2,
      score: step >= 2 ? item.score : null,
      showName: step >= 3,
      name: step >= 3 ? item.name : null,
      platinum: step >= 2 && !!item.platinum,
      lampsOn: step >= 2 ? lampsOn : 0,
      finale: step >= 4 && finale
    };
  }

  if (item.kind === 'overview' || item.kind === 'final') {
    return {
      type: item.kind,
      title: item.kind === 'overview' ? 'OVERVIEW' : 'FINAL RESULTS',
      fields: (item.fields || []).slice(0, item.visibleCount || 0).map((f) => ({
        key: f.key,
        label: f.label,
        value: formatStatValue(item.values?.[f.key], f.key)
      })),
      pctRows: item.kind === 'final' && item.visibleKeys?.includes('pct') ? item.values?.pct || [] : []
    };
  }

  if (item.kind === 'distribution') {
    const bands = (item.bands || []).slice(0, item.visibleBands || 0);
    return {
      type: 'distribution',
      bands,
      showCounts: item.showCounts,
      showPct: item.showPct,
      showChart: item.showChart,
      platinum: item.showPlatinum && item.platinumRevealed ? item.platinum : null,
      noteRounding: item.noteRounding,
      total: item.total
    };
  }

  if (item.kind === 'winners') {
    // Winners slide intentionally shows names (ceremony recap)
    return {
      type: 'winners',
      people: item.revealed ? item.people || [] : [],
      showPlatinum: item.showPlatinum !== false,
      empty: !!item.empty
    };
  }

  if (item.kind === 'customImage') {
    return {
      type: 'customImage',
      imageId: item.imageId || item.settings?.imageId || '',
      label: item.settings?.label || ''
    };
  }

  if (item.kind === 'customText') {
    const s = item.settings || {};
    return {
      type: 'customText',
      title: String(s.title || '').trim(),
      subTitle: String(s.subTitle || '').trim(),
      body: String(s.body || '').trim()
    };
  }

  return { type: 'idle' };
}

function buildWorstVenueState(item, step) {
  const count = item.count || 0;
  const order = item.revealOrder || [];
  const scores = item.scoresByWorst || {};
  if (step <= 0) return { type: 'worst', phase: 'pre' };
  if (step <= count) {
    const label = order[step - 1];
    return {
      type: 'worst',
      phase: 'solo',
      label,
      score: scores[label] ?? null
      // names intentionally omitted
    };
  }
  const lineup = [];
  for (let i = 1; i <= count; i += 1) {
    lineup.push({ label: i, score: scores[i] ?? null });
  }
  return { type: 'worst', phase: 'lineup', lineup };
}

function formatStatValue(v, key) {
  if (v == null) return '—';
  if (key === 'pct') return '';
  if (typeof v === 'number') return v.toLocaleString('ja-JP');
  return String(v);
}
