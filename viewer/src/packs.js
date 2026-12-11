// Option B Chapter Pack & Translation Update Manager.
// On Android (window.RezelosNative bridge), downloads/verifies/extracts per-chapter zips, text patches,
// and signed APK updates into app internal storage, served seamlessly over local asset overlay.
// On PC / full standalone builds where all assets live on disk, reports all playable chapters as installed.

const STORE_URL_KEY = 'rezelos.packBaseUrl';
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

export function getPackStatus() {
  if (!isNativePacks()) return null;
  try {
    return JSON.parse(window.RezelosNative.getStatus() || '{}');
  } catch {
    return {};
  }
}

export function getInstalledSet() {
  const st = getPackStatus();
  return st ? new Set(st.installed || []) : null;
}

export function getPatchVersion() {
  const st = getPackStatus();
  return st ? (st.patchVersion || st.bundledVersion || 'bundled') : 'local';
}

export function isChapterInstalled(chId) {
  const set = getInstalledSet();
  return set === null || set.has(chId);
}

function verTuple(v) {
  const m = String(v || '').match(/^v?(\d+)\.(\d+)\.(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : null;
}

export function needsPatchUpdate(status, manifest) {
  if (!status || !manifest?.patch?.sha256) return false;
  // Never downgrade newer APK builds against an older GitHub Release manifest
  if (manifest.apk?.versionCode && status.appVersionCode && Number(manifest.apk.versionCode) < Number(status.appVersionCode)) {
    return false;
  }
  const rv = verTuple(manifest.version), bv = verTuple(status.bundledVersion);
  if (rv && bv && (rv[0] !== bv[0] ? rv[0] < bv[0] : rv[1] !== bv[1] ? rv[1] < bv[1] : rv[2] < bv[2])) {
    return false;
  }
  const cur = String(status.patchSha || '').toLowerCase();
  const rem = String(manifest.patch.sha256).toLowerCase();
  if (cur && cur === rem) return false;
  // Don't re-download when local build omitted patchSha unless explicit version differs from local placeholder
  return !!(cur || status.patchVersion !== 'bundled');
}

export function needsAppUpdate(status, manifest) {
  if (!status || !manifest?.apk?.versionCode) return false;
  return Number(manifest.apk.versionCode) > Number(status.appVersionCode || 0);
}

export function chapterHasUpdate(chId, status, manifest) {
  if (!status || !manifest?.chapters || chId === 0) return false;
  if (!(status.installed || []).includes(chId)) return false;
  const localSha = String(status.chapterHashes?.[String(chId)] || '').toLowerCase();
  const remoteSha = String(manifest.chapters.find(c => c.id === chId)?.sha256 || '').toLowerCase();
  return !!(localSha && remoteSha && localSha !== remoteSha);
}

function callNativeCb(errLabel, invoke, onProgress = null) {
  return new Promise((resolve, reject) => {
    const cb = `__natCb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    window[cb] = (ev, val, msg) => {
      if (ev === 'progress') onProgress?.(val, msg);
      else if (ev === 'done') { delete window[cb]; resolve(msg ?? val); }
      else if (ev === 'error') { delete window[cb]; reject(new Error(msg || errLabel)); }
    };
    invoke(cb);
  });
}

export async function fetchManifest(baseUrl = getPackBaseUrl()) {
  const url = `${baseUrl.replace(/\/+$/, '')}/manifest.json?t=${Date.now()}`;
  if (isNativePacks() && window.RezelosNative?.fetchText) {
    const raw = await callNativeCb('Manifest fetch failed', cb => window.RezelosNative.fetchText(String(url), cb));
    return JSON.parse(raw);
  }
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function downloadPackNative(id, url, sha256 = '', onProgress = null, version = '') {
  if (!isNativePacks()) return Promise.reject(new Error('Native pack bridge unavailable on PC'));
  const res = await callNativeCb('Download failed', cb =>
    window.RezelosNative.downloadPack(String(id), String(url), String(sha256 || ''), String(version || ''), cb), onProgress);
  window.__clearPackCaches?.();
  return res;
}

export function installApkNative(url, sha256 = '', onProgress = null) {
  if (!window.RezelosNative?.downloadAndInstallApk) return Promise.reject(new Error('APK self-update unavailable'));
  return callNativeCb('APK update failed', cb =>
    window.RezelosNative.downloadAndInstallApk(String(url), String(sha256 || ''), cb), onProgress);
}

export async function importZipNative(onProgress = null) {
  if (!window.RezelosNative?.importPack) return Promise.reject(new Error('Native zip import unavailable on PC'));
  const res = await callNativeCb('Import failed', cb => window.RezelosNative.importPack(cb), onProgress);
  window.__clearPackCaches?.();
  return res;
}
