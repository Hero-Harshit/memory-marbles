import { EMOTIONS } from '../data/emotions';

const DB_NAME = 'MemoryMarblesDB';
const DB_VERSION = 1;
const STORE_NAME = 'vault';
const MEMORIES_KEY = 'allmemories';
const IDB_FLAG_KEY = 'mm_idb_migrated';

export const DEFAULT_MARBLE_SETTINGS = {
  showAuras: true,
  magneticRepulsion: true,
  randomDancing: true,
  pixieDust: true,
  showLabels: false,
  hoverSpeed: 5,
  hoverIntensity: 5,
  marbleSize: 5,
  marbleDensity: 5,
};

export function generateId(prefix = 'mem') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeMemory(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const validEmotion = EMOTIONS[raw.emotion] ? raw.emotion : 'joy';
  const validSecondary =
    raw.secondaryEmotion &&
    EMOTIONS[raw.secondaryEmotion] &&
    raw.secondaryEmotion !== validEmotion
      ? raw.secondaryEmotion
      : null;

  let parsedDate = Number(raw.date);
  if (!Number.isFinite(parsedDate) || parsedDate <= 0) {
    const strParsed = Date.parse(raw.date);
    parsedDate = Number.isFinite(strParsed) && strParsed > 0 ? strParsed : Date.now() - index * 1000;
  }

  const photos = Array.isArray(raw.photos)
    ? raw.photos
        .filter((p) => p && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'))
        .slice(0, 4)
        .map((p, i) => ({
          id: typeof p.id === 'string' && p.id.trim() ? p.id : generateId(`photo-${i}`),
          name: typeof p.name === 'string' && p.name.trim() ? p.name : `Photo ${i + 1}`,
          dataUrl: p.dataUrl,
        }))
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : generateId('mem'),
    emotion: validEmotion,
    secondaryEmotion: validSecondary,
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    date: parsedDate,
    isCore: Boolean(raw.isCore),
    photos,
  };
}

export function normalizeMemoriesList(list) {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set();
  const result = [];

  list.forEach((item, index) => {
    const normalized = normalizeMemory(item, index);
    if (!normalized) return;
    if (seenIds.has(normalized.id)) {
      normalized.id = generateId('mem');
    }
    seenIds.add(normalized.id);
    result.push(normalized);
  });

  return result;
}

export function getStarterMemories() {
  const now = Date.now();
  return [
    {
      id: 'starter-sunlit-afternoon',
      emotion: 'joy',
      secondaryEmotion: null,
      title: 'Sunlit Afternoon',
      description: 'Laughing so hard with friends on a warm summer evening that my chest hurt from smiling.',
      date: now - 86400000 * 4,
      isCore: false,
      photos: [],
    },
    {
      id: 'starter-graduation-day',
      emotion: 'joy',
      secondaryEmotion: 'sadness',
      title: 'Graduation Day',
      description: 'Standing in the crowd, happy for the future yet aching to say goodbye to four incredible years.',
      date: now - 86400000 * 2,
      isCore: true,
      photos: [],
    },
    {
      id: 'starter-old-photo-album',
      emotion: 'nostalgia',
      secondaryEmotion: 'joy',
      title: 'Old Photo Album',
      description: 'Finding an old polaroid from a childhood road trip and feeling an instant rush of warmth.',
      date: now - 86400000 * 1,
      isCore: false,
      photos: [],
    },
  ];
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGet(key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function idbSet(key, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function loadMemoriesFromStorage() {
  // 1. Prefer IndexedDB so large photo attachments never hit localStorage caps
  try {
    const idbData = await idbGet(MEMORIES_KEY);
    if (Array.isArray(idbData)) {
      return normalizeMemoriesList(idbData);
    }
  } catch (err) {
    console.warn('IndexedDB read fallback to localStorage:', err);
  }

  // 2. Migrate existing localStorage memories or initialize starter vault
  try {
    const localRaw = localStorage.getItem(MEMORIES_KEY);
    if (localRaw !== null) {
      const parsed = JSON.parse(localRaw);
      const normalized = Array.isArray(parsed) ? normalizeMemoriesList(parsed) : [];
      await saveMemoriesToStorage(normalized);
      return normalized;
    }
  } catch (err) {
    console.error('Failed to read localStorage memories:', err);
  }

  // 3. First visit: if never migrated, populate starter memories
  const alreadyMigrated = localStorage.getItem(IDB_FLAG_KEY) === '1';
  if (alreadyMigrated) {
    return [];
  }

  const starters = getStarterMemories();
  await saveMemoriesToStorage(starters);
  return starters;
}

export async function saveMemoriesToStorage(memories) {
  const normalized = normalizeMemoriesList(memories);

  try {
    await idbSet(MEMORIES_KEY, normalized);
    localStorage.setItem(IDB_FLAG_KEY, '1');
    // Remove legacy localStorage key once safely persisted in IndexedDB to avoid stale data or quota issues
    localStorage.removeItem(MEMORIES_KEY);
    return true;
  } catch (err) {
    console.warn('IndexedDB write fallback to localStorage:', err);
    try {
      localStorage.setItem(MEMORIES_KEY, JSON.stringify(normalized));
      return true;
    } catch (localErr) {
      console.error('Failed to persist memories:', localErr);
      return false;
    }
  }
}

export function sanitizeMarbleSettings(raw) {
  const merged = { ...DEFAULT_MARBLE_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  const clamp = (val, min, max, fallback) => {
    const num = Number(val);
    if (!Number.isFinite(num) || val === '') return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
  };

  return {
    showAuras: Boolean(merged.showAuras),
    magneticRepulsion: Boolean(merged.magneticRepulsion),
    randomDancing: Boolean(merged.randomDancing),
    pixieDust: Boolean(merged.pixieDust),
    showLabels: Boolean(merged.showLabels),
    hoverSpeed: clamp(merged.hoverSpeed, 0, 10, 5),
    hoverIntensity: clamp(merged.hoverIntensity, 0, 10, 5),
    marbleSize: clamp(merged.marbleSize, 1, 10, 5),
    marbleDensity: clamp(merged.marbleDensity, 1, 10, 5),
  };
}

export function loadMarbleSettings() {
  try {
    const stored = localStorage.getItem('marbleSettings');
    if (stored) {
      return sanitizeMarbleSettings(JSON.parse(stored));
    }
  } catch (e) {
    console.error('Failed to load marble settings:', e);
  }
  return { ...DEFAULT_MARBLE_SETTINGS };
}
