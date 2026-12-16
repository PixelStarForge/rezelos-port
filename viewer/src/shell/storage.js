// Persistent storage helper synchronizing browser localStorage with Android internal AtomicFile storage
// so saves, autosave/resume state, progression, and settings survive APK updates and sudden process kills.

export const SAVE_KEY = 'rezelos.saves';
export const PROGRESS_KEY = 'rezelos.progress';
export const SETTINGS_KEY = 'rezelos.settings';
export const STORE_URL_KEY = 'rezelos.packBaseUrl';

const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

const validId = id => Number.isFinite(id) || (typeof id === 'string' && id.trim() !== '');

export function isValidSave(s) {
  return isPlainObject(s) && validId(s.section) && validId(s.line);
}

export function sanitizeSaves(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isValidSave(v)) continue;
    const slot = { ...v };
    if (Array.isArray(v.points)) slot.points = [...v.points];
    if (slot._rev !== undefined) slot._rev = counter(slot._rev);
    out[k] = slot;
  }
  return out;
}

function saveTime(s) {
  return Number.isFinite(s?.time) && s.time > 0 ? s.time : 0;
}

// Revisions order new saves even when the device clock moves backwards.
// Legacy slots have revision zero and still compare by their display timestamp.
const counter = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const generation = p => counter(p?._reset);

export function reconcileSaves(localRaw, nativeRaw, reset = 0) {
  const merged = sanitizeSaves(nativeRaw);
  for (const [key, a] of Object.entries(sanitizeSaves(localRaw))) {
    const b = merged[key];
    const order = (key === 'auto' && generation(a) - generation(b))
      || counter(a._rev) - counter(b?._rev) || saveTime(a) - saveTime(b);
    if (!b || order > 0 || (order === 0 && (a.thumb || !b.thumb))) merged[key] = a;
  }
  if (generation(merged.auto) < reset) delete merged.auto;
  return merged;
}

const record = v => isPlainObject(v) ? v : {};

export function reconcileProgress(localRaw, nativeRaw) {
  // Only an explicit Reset Play Progress starts a new generation. Within
  // one generation, unlocks are cumulative regardless of the wall clock.
  let a = record(localRaw), b = record(nativeRaw);
  if (generation(a) < generation(b) ||
      (generation(a) === generation(b) && counter(a._updatedAt) < counter(b._updatedAt))) {
    [a, b] = [b, a];
  }
  if (generation(a) !== generation(b)) b = {};
  const out = { ...b, ...a };
  for (const field of ['cleared', 'seen', 'keys']) {
    const flags = { ...record(b[field]) };
    for (const [id, flag] of Object.entries(record(a[field]))) {
      if (flag || !flags[id]) flags[id] = flag;
    }
    out[field] = flags;
  }
  for (const field of ['scenes', 'routes']) {
    const lists = {};
    for (const side of [a, b]) {
      for (const [id, list] of Object.entries(record(side[field]))) {
        if (Array.isArray(list)) lists[id] = [...new Set([...(lists[id] || []), ...list])];
      }
    }
    out[field] = lists;
  }
  if (a.last || b.last) out.last = { ...record(b.last), ...record(a.last) };
  if (out._reset !== undefined) out._reset = generation(a);
  return out;
}

export function reconcileUserData(localMap, nativeMap) {
  const local = record(localMap), native = record(nativeMap);
  const progress = reconcileProgress(local[PROGRESS_KEY], native[PROGRESS_KEY]);
  const merged = {
    [SAVE_KEY]: reconcileSaves(local[SAVE_KEY], native[SAVE_KEY], generation(progress)),
    [PROGRESS_KEY]: progress,
    [SETTINGS_KEY]: { ...record(local[SETTINGS_KEY]), ...record(native[SETTINGS_KEY]) },
  };
  const url = v => typeof v === 'string' ? v.trim() : '';
  const base = url(native[STORE_URL_KEY]) || url(local[STORE_URL_KEY]);
  if (base) merged[STORE_URL_KEY] = base;

  const changedLocal = Object.keys(merged).some(k => JSON.stringify(local[k]) !== JSON.stringify(merged[k]));
  const changedNative = JSON.stringify(native) !== JSON.stringify(merged);
  return { merged, changedLocal, changedNative };
}

function localStore() {
  try { return globalThis.localStorage; } catch { return null; }
}

function readLocal(ls, key) {
  try {
    const raw = ls?.getItem(key);
    return key === STORE_URL_KEY ? raw : raw && JSON.parse(raw);
  } catch { return null; }
}

function withoutThumbs(saves) {
  const slim = sanitizeSaves(saves);
  for (const s of Object.values(slim)) {
    if (s.thumb) s.thumb = null;
  }
  return slim;
}

// A browser can still return the previous value after rejecting setItem.
const staleLocal = new Set();
function writeLocalSafe(ls, key, value, android) {
  const ok = tryLocalWrite(ls, key, value, android);
  if (ok) staleLocal.delete(key);
  else staleLocal.add(key);
  return ok;
}

function tryLocalWrite(ls, key, value, android) {
  if (!ls) return false;
  const put = (k, v) => ls.setItem(k, k === STORE_URL_KEY ? v : JSON.stringify(v));
  try {
    put(key, android && key === SAVE_KEY ? withoutThumbs(value) : value);
    return true;
  } catch {
    // Free space for ANY key. On PC preserve as many thumbnails as fit.
    const saves = sanitizeSaves(key === SAVE_KEY ? value : readLocal(ls, SAVE_KEY));
    const slots = Object.values(saves).filter(s => s.thumb).sort((a, b) => saveTime(a) - saveTime(b));
    for (const s of slots) {
      s.thumb = null;
      try {
        put(SAVE_KEY, saves);
        if (key !== SAVE_KEY) put(key, value);
        return true;
      } catch { /* keep dropping oldest */ }
    }
    return false;
  }
}

let nativeSnapshot = null;
let dirty = false;
let readFailed = false;
let batchDepth = 0;
const getNativeBridge = () => globalThis.window?.RezelosNative;

function readNative(bridge) {
  if (!bridge?.readUserData) return {};
  try {
    const raw = bridge.readUserData();
    if (raw == null) return null; // transient I/O failure, retry before writing
    try { return record(JSON.parse(raw)); }
    catch { return {}; } // malformed JSON: repair from the WebView mirror
  } catch { return null; }
}

export function hydrateStorage({ ls = localStore(), bridge = getNativeBridge(), force = false } = {}) {
  if (nativeSnapshot && !force) return nativeSnapshot;
  staleLocal.clear();
  const local = {};
  for (const key of [SAVE_KEY, PROGRESS_KEY, SETTINGS_KEY, STORE_URL_KEY]) local[key] = readLocal(ls, key);
  const native = readNative(bridge);
  readFailed = native === null;
  const { merged, changedLocal, changedNative } = reconcileUserData(local, native);
  nativeSnapshot = merged;
  dirty = changedNative && !!bridge?.writeUserData;
  // Back up legacy JPEGs before shrinking the Android mirror.
  const android = !!bridge?.writeUserData && !readFailed && flushStorage(true, bridge);
  if (changedLocal || android) {
    for (const [key, value] of Object.entries(merged)) writeLocalSafe(ls, key, value, android);
  }
  return nativeSnapshot;
}

export function flushStorage(sync = true, bridge = getNativeBridge()) {
  if (!nativeSnapshot) hydrateStorage({ bridge });
  if (!bridge?.writeUserData) return !bridge?.readUserData;
  try {
    if (readFailed) {
      const native = readNative(bridge);
      if (native === null) return false;
      nativeSnapshot = reconcileUserData(nativeSnapshot, native).merged;
      readFailed = false;
      dirty = true;
    }
    if (dirty) {
      if (bridge.writeUserData(JSON.stringify(nativeSnapshot)) === false) return false;
      dirty = false;
    }
    // Older APKs expose a void flushUserData(). New APKs report I/O errors.
    return !sync || (!!bridge.flushUserData && bridge.flushUserData() !== false);
  } catch { return false; }
}

export function readStorage(key, fallback, { ls = localStore(), bridge = getNativeBridge() } = {}) {
  hydrateStorage({ ls, bridge });
  if (readFailed) flushStorage(true, bridge);
  if (!bridge?.readUserData && !bridge?.writeUserData && !staleLocal.has(key)) {
    const val = readLocal(ls, key);
    if (val != null) return key === SAVE_KEY ? sanitizeSaves(val) : val;
  }
  return clone(nativeSnapshot[key] ?? fallback);
}

// Group the line, its key and its scene in one native snapshot. This scope
// must be synchronous: the bridge receives the snapshot before we return.
export function batchStorage(update, bridge = getNativeBridge()) {
  batchDepth++;
  try { update(); }
  finally {
    batchDepth--;
    if (!batchDepth && dirty) flushStorage(false, bridge);
  }
}

export function writeStorage(key, value, { immediate = false, ls = localStore(), bridge = getNativeBridge() } = {}) {
  hydrateStorage({ ls, bridge });
  const previous = nativeSnapshot[key];
  if (key === SAVE_KEY) {
    nativeSnapshot[key] = reconcileSaves(value, previous, generation(nativeSnapshot[PROGRESS_KEY]));
  } else if (key === PROGRESS_KEY) {
    const progress = { ...value, _updatedAt: Math.max(Date.now(), counter(previous._updatedAt) + 1) };
    nativeSnapshot[key] = reconcileProgress(progress, previous);
    if (generation(progress) > generation(previous)) {
      // The reset and removal of CONTINUE must reach AtomicFile together.
      delete nativeSnapshot[SAVE_KEY].auto;
      writeLocalSafe(ls, SAVE_KEY, nativeSnapshot[SAVE_KEY], !!bridge?.writeUserData);
    }
  } else if (key === SETTINGS_KEY) {
    nativeSnapshot[key] = { ...previous, ...clone(record(value)) };
  } else {
    nativeSnapshot[key] = value;
  }
  // Hand off before returning to the event loop. Java coalesces disk I/O;
  // lifecycle hooks can now drain the queue even if the renderer is frozen.
  dirty = !!bridge?.writeUserData;
  const submitted = (batchDepth > 0 && !immediate) || flushStorage(immediate, bridge);
  const ok = writeLocalSafe(ls, key, nativeSnapshot[key], submitted && !!bridge?.writeUserData);
  return bridge?.writeUserData ? submitted : ok;
}

export function flushActiveSave() {
  const shell = globalThis.window?.viewer?.shell;
  return shell?.flushSave ? shell.flushSave() : flushStorage(true);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('pagehide', flushActiveSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushActiveSave();
  });
}
