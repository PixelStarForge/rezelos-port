// Persistent storage helper synchronizing browser localStorage with Android internal AtomicFile storage
// so saves, autosave/resume state, progression, and settings survive APK updates and sudden process kills.

export const SAVE_KEY = 'rezelos.saves';
export const PROGRESS_KEY = 'rezelos.progress';
export const SETTINGS_KEY = 'rezelos.settings';
export const STORE_URL_KEY = 'rezelos.packBaseUrl';

const DEBOUNCE_MS = 1500;
const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function isValidSave(s) {
  return isPlainObject(s)
    && (typeof s.section === 'number' ? Number.isFinite(s.section) : typeof s.section === 'string' && s.section !== '')
    && s.line != null;
}

export function sanitizeSaves(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isValidSave(v)) out[k] = v;
  }
  return out;
}

function saveTime(s) {
  return Number.isFinite(s?.time) && s.time > 0 ? s.time : 0;
}

export function reconcileSaves(localRaw, nativeRaw) {
  const local = sanitizeSaves(localRaw);
  const native = sanitizeSaves(nativeRaw);
  const merged = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(native)])) {
    const a = local[k], b = native[k];
    if (!a) { merged[k] = b; continue; }
    if (!b) { merged[k] = a; continue; }
    const ta = saveTime(a), tb = saveTime(b);
    if (tb > ta) merged[k] = b;
    else if (ta > tb) merged[k] = a;
    else merged[k] = !a.thumb && b.thumb ? b : a;
  }
  return merged;
}

function hasProgressData(p) {
  if (!isPlainObject(p)) return false;
  return Object.keys(p.cleared || {}).length > 0
    || Object.keys(p.scenes || {}).length > 0
    || Object.keys(p.seen || {}).length > 0
    || p.last?.section != null;
}

export function reconcileProgress(localRaw, nativeRaw) {
  const lOk = isPlainObject(localRaw), nOk = isPlainObject(nativeRaw);
  if (!lOk && !nOk) return { cleared: {}, seen: {} };
  if (!lOk) return nativeRaw;
  if (!nOk) return localRaw;
  const lt = Number.isFinite(localRaw._updatedAt) ? localRaw._updatedAt : 0;
  const nt = Number.isFinite(nativeRaw._updatedAt) ? nativeRaw._updatedAt : 0;
  if (nt > lt) return nativeRaw;
  if (lt > nt) return localRaw;
  if (!hasProgressData(localRaw) && hasProgressData(nativeRaw)) return nativeRaw;
  if (!hasProgressData(nativeRaw)) return localRaw;
  // Legacy merge when both lack _updatedAt: keep union of cleared/scenes so neither side loses progress
  const out = clone(localRaw);
  out.cleared ||= {};
  for (const [k, v] of Object.entries(nativeRaw.cleared || {})) {
    if (!out.cleared[k]) out.cleared[k] = v;
  }
  out.scenes ||= {};
  for (const [sid, arr] of Object.entries(nativeRaw.scenes || {})) {
    if (!Array.isArray(arr)) continue;
    const set = new Set([...(Array.isArray(out.scenes[sid]) ? out.scenes[sid] : []), ...arr]);
    out.scenes[sid] = [...set];
  }
  if (!out.last && nativeRaw.last) out.last = nativeRaw.last;
  return out;
}

export function reconcileUserData(localMap, nativeMap) {
  const local = isPlainObject(localMap) ? localMap : {};
  const native = isPlainObject(nativeMap) ? nativeMap : {};
  const merged = {};

  merged[SAVE_KEY] = reconcileSaves(local[SAVE_KEY], native[SAVE_KEY]);
  merged[PROGRESS_KEY] = reconcileProgress(local[PROGRESS_KEY], native[PROGRESS_KEY]);
  merged[SETTINGS_KEY] = isPlainObject(local[SETTINGS_KEY])
    ? local[SETTINGS_KEY]
    : (isPlainObject(native[SETTINGS_KEY]) ? native[SETTINGS_KEY] : {});

  const localUrl = typeof local[STORE_URL_KEY] === 'string' && local[STORE_URL_KEY].trim() ? local[STORE_URL_KEY].trim() : '';
  const nativeUrl = typeof native[STORE_URL_KEY] === 'string' && native[STORE_URL_KEY].trim() ? native[STORE_URL_KEY].trim() : '';
  if (localUrl || nativeUrl) merged[STORE_URL_KEY] = localUrl || nativeUrl;

  const changedLocal =
    JSON.stringify(sanitizeSaves(local[SAVE_KEY])) !== JSON.stringify(merged[SAVE_KEY])
    || JSON.stringify(local[PROGRESS_KEY] ?? null) !== JSON.stringify(merged[PROGRESS_KEY])
    || (!isPlainObject(local[SETTINGS_KEY]) && Object.keys(merged[SETTINGS_KEY]).length > 0)
    || (!localUrl && !!nativeUrl);
  const changedNative = JSON.stringify(native) !== JSON.stringify(merged);

  return { merged, changedLocal, changedNative };
}

function readJsonLocal(ls, key) {
  try {
    const raw = ls?.getItem?.(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalSafe(ls, key, value) {
  if (!ls?.setItem) return false;
  if (key === STORE_URL_KEY) {
    try { ls.setItem(key, String(value || '')); return true; } catch { return false; }
  }
  try {
    ls.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    if (key !== SAVE_KEY || !isPlainObject(value)) return false;
    // QuotaExceededError fallback: strip thumbnails from localStorage copy only while keeping full native backup.
    const slim = clone(value);
    const entries = Object.entries(slim).filter(([, s]) => s?.thumb).sort((a, b) => saveTime(a[1]) - saveTime(b[1]));
    for (const [, s] of entries) {
      s.thumb = null;
      try { ls.setItem(key, JSON.stringify(slim)); return true; } catch { /* keep dropping oldest */ }
    }
    return false;
  }
}

let hydrated = false;
let nativeSnapshot = null;
let dirty = false;
let flushTimer = null;

function clearFlushTimer() {
  if (flushTimer !== null) { clearTimeout(flushTimer); flushTimer = null; }
}

function getNativeBridge() {
  return typeof window !== 'undefined' ? window.RezelosNative : null;
}

export function hydrateStorage({ ls = typeof localStorage !== 'undefined' ? localStorage : null, bridge = getNativeBridge(), force = false } = {}) {
  if (hydrated && !force) return nativeSnapshot;
  hydrated = true;

  const localMap = {
    [SAVE_KEY]: readJsonLocal(ls, SAVE_KEY),
    [PROGRESS_KEY]: readJsonLocal(ls, PROGRESS_KEY),
    [SETTINGS_KEY]: readJsonLocal(ls, SETTINGS_KEY),
    [STORE_URL_KEY]: (() => { try { return ls?.getItem?.(STORE_URL_KEY) || ''; } catch { return ''; } })(),
  };

  let nativeMap = {};
  if (bridge?.readUserData) {
    try {
      const parsed = JSON.parse(bridge.readUserData() || '{}');
      if (isPlainObject(parsed)) nativeMap = parsed;
    } catch { /* ignore corrupt backup; backfill from valid local */ }
  }

  const { merged, changedLocal, changedNative } = reconcileUserData(localMap, nativeMap);
  nativeSnapshot = merged;

  if (changedLocal && ls) {
    for (const key of [SAVE_KEY, PROGRESS_KEY, SETTINGS_KEY, STORE_URL_KEY]) {
      if (merged[key] !== undefined) writeLocalSafe(ls, key, merged[key]);
    }
  }
  if (changedNative && bridge?.writeUserData) {
    try {
      bridge.writeUserData(JSON.stringify(nativeSnapshot));
      bridge.flushUserData?.();
    } catch { /* ignore */ }
  }
  return nativeSnapshot;
}

export function flushStorage(sync = true, bridge = getNativeBridge()) {
  clearFlushTimer();
  if (!hydrated) hydrateStorage({ bridge });
  if (dirty && bridge?.writeUserData && nativeSnapshot) {
    try {
      bridge.writeUserData(JSON.stringify(nativeSnapshot));
      dirty = false;
    } catch { /* ignore */ }
  }
  if (sync && bridge?.flushUserData) {
    try { bridge.flushUserData(); } catch { /* ignore */ }
  }
}

export function readStorage(key, fallback, { ls = typeof localStorage !== 'undefined' ? localStorage : null, bridge = getNativeBridge() } = {}) {
  hydrateStorage({ ls, bridge });
  if (key === STORE_URL_KEY) {
    try { return ls?.getItem?.(key) || nativeSnapshot?.[key] || fallback; } catch { return nativeSnapshot?.[key] || fallback; }
  }
  const val = readJsonLocal(ls, key);
  if (val != null) return key === SAVE_KEY ? sanitizeSaves(val) : val;
  const fromNative = nativeSnapshot?.[key];
  if (fromNative != null) return clone(key === SAVE_KEY ? sanitizeSaves(fromNative) : fromNative);
  return fallback;
}

export function writeStorage(key, value, { immediate = false, ls = typeof localStorage !== 'undefined' ? localStorage : null, bridge = getNativeBridge() } = {}) {
  hydrateStorage({ ls, bridge });
  const copy = key === SAVE_KEY ? sanitizeSaves(value)
    : (key === PROGRESS_KEY && isPlainObject(value) ? { ...clone(value), _updatedAt: Date.now() }
      : (isPlainObject(value) ? clone(value) : value));
  nativeSnapshot[key] = copy;
  dirty = true;

  const ok = writeLocalSafe(ls, key, copy);
  if (bridge?.writeUserData) {
    if (immediate) flushStorage(true, bridge);
    else if (flushTimer === null) {
      flushTimer = setTimeout(() => { flushTimer = null; flushStorage(false, bridge); }, DEBOUNCE_MS);
    }
  }
  return ok;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('pagehide', () => flushStorage(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushStorage(true);
  });
}
