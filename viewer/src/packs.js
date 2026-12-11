// Option B Chapter Pack & Translation Update Manager.
// On Android (window.RezelosNative bridge), downloads/verifies/extracts per-chapter zips and tiny text patches
// into app internal storage (filesDir/packs), served seamlessly over local asset overlay.
// On PC / full standalone builds where all assets live on disk, reports all playable chapters as installed.

const STORE_URL_KEY = 'rezelos.packBaseUrl';
// Default GitHub Releases base URL (editable in-app via Settings -> Story -> Packs & Updates)
const DEFAULT_BASE_URL = 'https://github.com/PixelStarForge/rezelos-port/releases/latest/download/';

export const isNativePacks = () => typeof window !== 'undefined' && !!window.RezelosNative;

export function getPackBaseUrl() {
  try {
    return localStorage.getItem(STORE_URL_KEY) || window.RezelosNative?.getDefaultBaseUrl?.() || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export function setPackBaseUrl(url) {
  try {
    const clean = String(url || '').trim().replace(/\/+$/, '') + '/';
    localStorage.setItem(STORE_URL_KEY, clean);
    return clean;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export function getInstalledSet() {
  if (!isNativePacks()) return null; // null = full PC build (all playable chapters on disk)
  try {
    const st = JSON.parse(window.RezelosNative.getStatus() || '{}');
    return new Set(st.installed || []);
  } catch {
    return new Set();
  }
}

export function getPatchVersion() {
  if (!isNativePacks()) return 'local';
  try {
    return JSON.parse(window.RezelosNative.getStatus() || '{}').patchVersion || 'bundled';
  } catch {
    return 'bundled';
  }
}

export function isChapterInstalled(chId) {
  const set = getInstalledSet();
  return set === null || set.has(chId);
}

export async function fetchManifest(baseUrl = getPackBaseUrl()) {
  const url = `${baseUrl.replace(/\/+$/, '')}/manifest.json?t=${Date.now()}`;
  if (isNativePacks() && window.RezelosNative?.fetchText) {
    const raw = await new Promise((resolve, reject) => {
      const cb = `__manCb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      window[cb] = (ev, _val, msg) => {
        if (ev === 'done') { delete window[cb]; resolve(msg); }
        else if (ev === 'error') { delete window[cb]; reject(new Error(msg || 'Manifest fetch failed')); }
      };
      window.RezelosNative.fetchText(String(url), cb);
    });
    return JSON.parse(raw);
  }
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function downloadPackNative(id, url, sha256 = '', onProgress = null) {
  return new Promise((resolve, reject) => {
    if (!isNativePacks()) return reject(new Error('Native pack bridge unavailable on PC'));
    const cb = `__packCb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    window[cb] = (ev, val, msg) => {
      if (ev === 'progress') onProgress?.(val, msg);
      else if (ev === 'done') { delete window[cb]; resolve(val); }
      else if (ev === 'error') { delete window[cb]; reject(new Error(msg || 'Download failed')); }
    };
    window.RezelosNative.downloadPack(String(id), String(url), String(sha256 || ''), cb);
  });
}

export function importZipNative(onProgress = null) {
  return new Promise((resolve, reject) => {
    if (!window.RezelosNative?.importPack) return reject(new Error('Native zip import unavailable on PC'));
    const cb = `__importCb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    window[cb] = (ev, val, msg) => {
      if (ev === 'progress') onProgress?.(val, msg);
      else if (ev === 'done') { delete window[cb]; resolve(val); }
      else if (ev === 'error') { delete window[cb]; reject(new Error(msg || 'Import failed')); }
    };
    window.RezelosNative.importPack(cb);
  });
}
