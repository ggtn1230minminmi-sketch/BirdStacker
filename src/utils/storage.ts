import { createDefaultSampleSessions, DEFAULT_LOCATIONS } from '../data/birdMaster';
import type {
  BirdingSession,
  FeaturesMap,
  FlockSize,
  TimelineEntry,
} from '../types/birdstacker';
import { sortSessionsDesc, todayYYYYMMDD, uid } from './birdHelpers';

const DB_NAME = 'BirdStackerDB';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';

const LEGACY_LS_SESSIONS = 'birdstacker_v3_sessions';
const LEGACY_LS_LOCATIONS = 'birdstacker_v3_locations';
const LEGACY_LS_BIRDS = 'birdstacker_v3_custom_birds';

export type StorageMode = 'indexeddb' | 'localstorage' | 'memory';

let dbInstance: IDBDatabase | null = null;
let storageMode: StorageMode = 'memory';
const memStore: Record<string, unknown> = {};

function openIndexedDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 1500);

    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const database = (e.target as IDBOpenDBRequest).result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = (e) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve((e.target as IDBOpenDBRequest).result);
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      req.onblocked = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

function hasLocalStorage(): boolean {
  try {
    const k = '__bs_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export async function initStorage(): Promise<StorageMode> {
  const database = await openIndexedDB();
  if (database) {
    dbInstance = database;
    storageMode = 'indexeddb';
  } else if (hasLocalStorage()) {
    storageMode = 'localstorage';
  } else {
    storageMode = 'memory';
  }
  return storageMode;
}

export function getStorageMode(): StorageMode {
  return storageMode;
}

export function storageGet<T>(key: string): Promise<T | null> {
  return new Promise((resolve) => {
    if (storageMode === 'indexeddb' && dbInstance) {
      try {
        const tx = dbInstance.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          resolve(req.result !== undefined ? (req.result as T) : null);
        };
        req.onerror = () => {
          resolve(memStore[key] !== undefined ? (memStore[key] as T) : null);
        };
      } catch {
        resolve(memStore[key] !== undefined ? (memStore[key] as T) : null);
      }
      return;
    }

    if (storageMode === 'localstorage') {
      try {
        const raw = window.localStorage.getItem(`bs_fb_${key}`);
        resolve(raw ? (JSON.parse(raw) as T) : null);
      } catch {
        resolve(null);
      }
      return;
    }

    resolve(memStore[key] !== undefined ? (memStore[key] as T) : null);
  });
}

export function storageSet(key: string, val: unknown): Promise<boolean> {
  memStore[key] = val;
  return new Promise((resolve) => {
    if (storageMode === 'indexeddb' && dbInstance) {
      try {
        const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
      return;
    }

    if (storageMode === 'localstorage') {
      try {
        window.localStorage.setItem(`bs_fb_${key}`, JSON.stringify(val));
        resolve(true);
      } catch {
        resolve(false);
      }
      return;
    }

    resolve(true);
  });
}

export function normalizeEntry(raw: Record<string, unknown>): TimelineEntry | null {
  if (!raw || typeof raw !== 'object') return null;

  if (raw.type === 'memo') {
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('memo'),
      type: 'memo',
      time: typeof raw.time === 'string' && raw.time ? raw.time : '08:00',
      text: String(raw.text || ''),
    };
  }

  const features: FeaturesMap = {};
  const rawFeat =
    (raw.features && typeof raw.features === 'object' ? raw.features : null) ||
    (raw.statuses && typeof raw.statuses === 'object' ? raw.statuses : null);

  if (rawFeat) {
    const f = rawFeat as Record<string, unknown>;
    if (f.male) features.male = true;
    if (f.female) features.female = true;
    if (f.pair) features.pair = true;
    if (f.juvenile) features.juvenile = true;
    if (f.parentChild) features.parentChild = true;
    if (f.voiceOnly || f.voice) features.voiceOnly = true;
    if (f.uncertain) features.uncertain = true;
    if (f.photo) features.photo = true;
  } else if (raw.tags && typeof raw.tags === 'object') {
    const tags = raw.tags as Record<string, unknown>;
    if (tags.voice) features.voiceOnly = true;
    if (tags.juvenile) features.juvenile = true;
    if (tags.photo) features.photo = true;
  }

  let flockSize: FlockSize | null = (raw.flockSize as FlockSize) || null;
  if (!flockSize && typeof raw.flockKey === 'string') {
    const legacyMap: Record<string, FlockSize> = {
      flock_20: '群れ',
      flock_50: '小群',
      flock_100: '中群',
      flock_100plus: '大群',
    };
    flockSize = legacyMap[raw.flockKey] || null;
  }

  let count: number | null = null;
  if (!flockSize) {
    const parsedCount = parseInt(String(raw.count ?? '1'), 10);
    count = !Number.isNaN(parsedCount) && parsedCount >= 1 ? parsedCount : 1;
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('bird'),
    type: 'bird',
    time: typeof raw.time === 'string' && raw.time ? raw.time : '08:00',
    name: String(raw.name || raw.birdName || '不明種'),
    count,
    flockSize,
    features,
    memo: String(raw.memo || raw.note || ''),
  };
}

export function normalizeSession(raw: Record<string, unknown>): BirdingSession {
  const rawEntries = Array.isArray(raw.entries)
    ? raw.entries
    : Array.isArray(raw.sightings)
      ? raw.sightings
      : [];

  const entries: TimelineEntry[] = [];
  rawEntries.forEach((item) => {
    if (item && typeof item === 'object') {
      const norm = normalizeEntry(item as Record<string, unknown>);
      if (norm) entries.push(norm);
    }
  });

  const photos = Array.isArray(raw.photos)
    ? raw.photos.filter((p): p is string => typeof p === 'string' && p.startsWith('data:image'))
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('sess'),
    date: typeof raw.date === 'string' && raw.date ? raw.date : todayYYYYMMDD(),
    startTime: typeof raw.startTime === 'string' && raw.startTime ? raw.startTime : '08:00',
    endTime: typeof raw.endTime === 'string' ? raw.endTime : '',
    weather: typeof raw.weather === 'string' && raw.weather ? raw.weather : '☀️ 晴れ',
    location: String(raw.location || '未設定の探鳥地'),
    summaryMemo: String(raw.summaryMemo || raw.overallMemo || ''),
    entries,
    photos,
  };
}

export async function loadInitialAppData(): Promise<{
  sessions: BirdingSession[];
  activeSession: BirdingSession | null;
  locations: string[];
  customBirds: string[];
  migrated: boolean;
}> {
  await initStorage();

  const [savedSessions, savedActive, savedLocs, savedBirds] = await Promise.all([
    storageGet<Record<string, unknown>[]>('sessions'),
    storageGet<Record<string, unknown> | null>('activeSession'),
    storageGet<string[]>('locations'),
    storageGet<string[]>('customBirds'),
  ]);

  if (Array.isArray(savedSessions)) {
    return {
      sessions: sortSessionsDesc(savedSessions.map(normalizeSession)),
      activeSession: savedActive ? normalizeSession(savedActive) : null,
      locations: Array.isArray(savedLocs) && savedLocs.length > 0 ? savedLocs : [...DEFAULT_LOCATIONS],
      customBirds: Array.isArray(savedBirds) ? savedBirds : [],
      migrated: false,
    };
  }

  let migrated = false;
  let sessions: BirdingSession[] = [];
  let locations = [...DEFAULT_LOCATIONS];
  let customBirds: string[] = [];

  try {
    const legSess = window.localStorage.getItem(LEGACY_LS_SESSIONS);
    const legLocs = window.localStorage.getItem(LEGACY_LS_LOCATIONS);
    const legBirds = window.localStorage.getItem(LEGACY_LS_BIRDS);
    if (legSess || legLocs || legBirds) {
      const parsedS = legSess ? (JSON.parse(legSess) as Record<string, unknown>[]) : [];
      sessions = Array.isArray(parsedS) ? parsedS.map(normalizeSession) : [];
      if (legLocs) {
        const parsedL = JSON.parse(legLocs) as string[];
        if (Array.isArray(parsedL) && parsedL.length > 0) locations = parsedL;
      }
      if (legBirds) {
        const parsedB = JSON.parse(legBirds) as string[];
        if (Array.isArray(parsedB)) customBirds = parsedB;
      }
      migrated = true;
    }
  } catch {
    migrated = false;
  }

  if (!migrated) {
    sessions = createDefaultSampleSessions();
  }

  sessions = sortSessionsDesc(sessions);

  await Promise.all([
    storageSet('sessions', sessions),
    storageSet('activeSession', null),
    storageSet('locations', locations),
    storageSet('customBirds', customBirds),
  ]);

  return {
    sessions,
    activeSession: null,
    locations,
    customBirds,
    migrated,
  };
}

export function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.75));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = reject;
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
