import { COMMON_BIRDS, FEATURE_OPTIONS, FLOCK_LEVELS, KANJI_TO_BIRDS } from '../data/birdMaster';
import type {
  BirdEntry,
  BirdingSession,
  BirdPrediction,
  FlockSize,
  SessionStats,
  TimelineEntry,
} from '../types/birdstacker';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function todayYYYYMMDD(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatJpDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  const dt = new Date(y, m - 1, d);
  const wdays = ['日', '月', '火', '水', '木', '金', '土'];
  const w = Number.isNaN(dt.getDay()) ? '' : `(${wdays[dt.getDay()]})`;
  return `${parts[0]}/${parts[1]}/${parts[2]}${w}`;
}

export function toKatakana(s: string): string {
  return String(s || '').replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

export function toHiragana(s: string): string {
  return String(s || '').replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function getFlockMeta(flockSize: FlockSize | string | null | undefined) {
  if (!flockSize) return null;
  return FLOCK_LEVELS.find((f) => f.key === flockSize || f.label === flockSize) || null;
}

export function sortEntriesAsc(entries: TimelineEntry[]): TimelineEntry[] {
  return [...entries].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

export function sortSessionsDesc(sessions: BirdingSession[]): BirdingSession[] {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.startTime || '').localeCompare(a.startTime || '');
  });
}

export function calcSessionStats(session: BirdingSession): SessionStats {
  const speciesMap: Record<string, boolean> = {};
  const uniqueSpeciesOrder: string[] = [];
  let numericBirdsSum = 0;
  let birdRecordsCount = 0;
  let flockRecordsCount = 0;
  let memoCount = 0;

  (session.entries || []).forEach((e) => {
    if (e.type === 'memo') {
      memoCount++;
      return;
    }
    birdRecordsCount++;
    if (e.name && !speciesMap[e.name]) {
      speciesMap[e.name] = true;
      uniqueSpeciesOrder.push(e.name);
    }
    if (e.flockSize) {
      flockRecordsCount++;
    } else if (typeof e.count === 'number' && e.count > 0) {
      numericBirdsSum += e.count;
    }
  });

  return {
    speciesCount: uniqueSpeciesOrder.length,
    uniqueSpeciesOrder,
    numericBirdsSum,
    birdRecordsCount,
    flockRecordsCount,
    memoCount,
    photoCount: (session.photos || []).length,
  };
}

export function formatEntryBadgeLabel(entry: BirdEntry): string {
  if (entry.flockSize) {
    const meta = getFlockMeta(entry.flockSize);
    return meta ? `${meta.label}（${meta.desc}）` : entry.flockSize;
  }
  const n = typeof entry.count === 'number' && entry.count > 0 ? entry.count : 1;
  return `×${n}`;
}

export function getBirdPredictions(
  keyword: string,
  sessions: BirdingSession[],
  activeSession: BirdingSession | null,
  customBirds: string[],
): BirdPrediction[] {
  const q = String(keyword || '').trim();
  const freq: Record<string, number> = {};

  const scan = (sess: BirdingSession | null) => {
    if (!sess || !Array.isArray(sess.entries)) return;
    sess.entries.forEach((e) => {
      if (e.type === 'bird' && e.name) {
        freq[e.name] = (freq[e.name] || 0) + 1;
      }
    });
  };

  sessions.forEach(scan);
  scan(activeSession);
  customBirds.forEach((b) => {
    freq[b] = (freq[b] || 0) + 1;
  });

  const dict: Record<string, { name: string; kata: string; hira: string; freq: number }> = {};
  COMMON_BIRDS.forEach((b) => {
    dict[b.name] = {
      name: b.name,
      kata: b.kana,
      hira: toHiragana(b.kana),
      freq: freq[b.name] || 0,
    };
  });
  Object.keys(freq).forEach((name) => {
    if (!dict[name]) {
      const k = toKatakana(name);
      dict[name] = { name, kata: k, hira: toHiragana(k), freq: freq[name] };
    }
  });

  if (!q) {
    const historyBirds = Object.values(dict)
      .filter((x) => x.freq > 0)
      .sort((a, b) => b.freq - a.freq);
    if (historyBirds.length > 0) return historyBirds.slice(0, 8);
    return COMMON_BIRDS.slice(0, 8).map((b) => ({ name: b.name, freq: 0 }));
  }

  const qKata = toKatakana(q);
  const qHira = toHiragana(q);
  const kanjiHits: Record<string, boolean> = {};
  Object.keys(KANJI_TO_BIRDS).forEach((k) => {
    if (q.includes(k)) {
      KANJI_TO_BIRDS[k].forEach((target) => {
        kanjiHits[target] = true;
      });
    }
  });

  const list: BirdPrediction[] = [];
  Object.keys(dict).forEach((name) => {
    const item = dict[name];
    const hit =
      item.name.includes(q) ||
      toKatakana(item.name).includes(qKata) ||
      (item.kata && item.kata.includes(qKata)) ||
      (item.hira && item.hira.includes(qHira)) ||
      Boolean(kanjiHits[name]);

    if (hit) {
      list.push({
        name: item.name,
        freq: item.freq,
        starts: item.name.startsWith(q) || Boolean(item.hira && item.hira.startsWith(qHira)),
      });
    }
  });

  list.sort((a, b) => {
    if (Boolean(a.starts) !== Boolean(b.starts)) return a.starts ? -1 : 1;
    if (b.freq !== a.freq) return b.freq - a.freq;
    return a.name.localeCompare(b.name, 'ja');
  });

  return list.slice(0, 12);
}

export function buildClipboardText(session: BirdingSession): string {
  const sortedEntries = sortEntriesAsc(session.entries || []);
  const st = calcSessionStats(session);
  const timeText = session.startTime
    ? session.endTime
      ? `${session.startTime} 〜 ${session.endTime}`
      : `${session.startTime} 〜`
    : '';

  const summaryBadgeText =
    st.numericBirdsSum > 0
      ? `確認 ${st.speciesCount}種 / 計 ${st.numericBirdsSum}羽（${st.birdRecordsCount}件）`
      : `確認 ${st.speciesCount}種 / 記録 ${st.birdRecordsCount}件`;

  const lines: string[] = [];
  lines.push(`【BirdStacker】${session.location}`);
  lines.push(`${formatJpDate(session.date)}${timeText ? `  ${timeText}` : ''}  ${session.weather}`);
  lines.push(summaryBadgeText);
  lines.push('------------------------------');

  sortedEntries.forEach((e) => {
    if (e.type === 'memo') {
      lines.push(`${e.time || '--:--'} [メモ] ${e.text}`);
    } else {
      const feats = FEATURE_OPTIONS.filter((f) => e.features && e.features[f.key]).map((f) => f.label);
      let row = `${e.time || '--:--'} ${e.name} ${formatEntryBadgeLabel(e)}`;
      if (feats.length > 0) row += ` [${feats.join('・')}]`;
      if (e.memo) row += ` — ${e.memo}`;
      lines.push(row);
    }
  });

  if (session.summaryMemo && session.summaryMemo.trim()) {
    lines.push('------------------------------');
    lines.push('【総括・感想メモ】');
    lines.push(session.summaryMemo.trim());
  }

  return lines.join('\n');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}
