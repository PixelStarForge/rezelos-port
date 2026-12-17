// Option B Chapter Pack & Translation Update Manager.
// On Android (window.RezelosNative bridge), downloads/verifies/extracts per-chapter zips, text patches,
// and signed APK updates into app internal storage, served seamlessly over local asset overlay.
// On PC / full standalone builds where all assets live on disk, reports all playable chapters as installed.

import { STORE_URL_KEY, readStorage, writeStorage, flushActiveSave } from './shell/storage.js';

const DEFAULT_BASE_URL = 'https://github.com/PixelStarForge/rezelos-port/releases/latest/download/';

export const isNativePacks = () => typeof window !== 'undefined' && !!window.RezelosNative && !window.RezelosNative.isLocalPublic;

export function getPackBaseUrl() {
  try {
    return readStorage(STORE_URL_KEY, '') || window.RezelosNative?.getDefaultBaseUrl?.() || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export function setPackBaseUrl(url) {
  try {
    const clean = String(url || '').trim().replace(/\/+$/, '') + '/';
    writeStorage(STORE_URL_KEY, clean, { immediate: true });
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
  if (cur) return true;
  const installed = status.patchVersion === 'bundled' ? status.bundledVersion : status.patchVersion;
  const available = manifest.patch.version || manifest.version;
  return !!(installed && available && installed !== available);
}

export function needsAppUpdate(status, manifest) {
  if (!status || status.platform === 'desktop' || !manifest?.apk?.versionCode) return false;
  return Number(manifest.apk.versionCode) > Number(status.appVersionCode || 0);
}

// Pre-deterministic Chapter 1 installs recorded only the archive SHA. The two
// published releases and the local v1.0.4 build differ only in ZIP metadata
// and the formatting of seven .videos.json files. Match full verified hashes.
const legacyChapterArchives = new Set([
  '198e6eed5ad7439635dd1966a8660b2162052380a15ff902899d144a6b4545ef',
  'e0da5cfb0e040d6108c3541772c247c5edd8f3ba9b68338942be27e07113e0e7',
  'c64eb8d8b9b86a775932d413da7cb2be80f06c668475c86832f573e10172e6a9',
]);
const publishedChapterContent = '5951f08458954365d69034a332c27585ac9e8ba87826a7be5d2c7820a1d7851e';
const localChapterContent = 'f5d1946d67bfe6683301bb378572a41a06387edb456e0cddc87ca2d5db12d081';

function contentHash(sha, content) {
  const digest = String(content || '').trim().toLowerCase();
  if (digest === localChapterContent || (!digest && legacyChapterArchives.has(sha))) return publishedChapterContent;
  return digest;
}

function packHasUpdate(localSha, localContentSha, entry) {
  const local = String(localSha || '').trim().toLowerCase();
  const remote = String(entry?.sha256 || '').trim().toLowerCase();
  const installed = contentHash(local, localContentSha);
  const available = contentHash(remote, entry?.contentSha256);
  if (installed && available) return installed !== available;
  return !!(local && remote && local !== remote);
}

export function chapterHasUpdate(id, status, manifest) {
  if (id === 0 || !status?.installed?.includes(id)) return false;
  const entry = manifest?.chapters?.find(ch => ch.id === id);
  return packHasUpdate(status.chapterHashes?.[id], status.chapterContentHashes?.[id], entry);
}

export function isExtraInstalled(id, status = getPackStatus()) {
  return status === null || !!(status?.extraInstalled?.includes(id) || status?.extraHashes?.[id]);
}

export function extraHasUpdate(id, status, manifest) {
  if (!status || !isExtraInstalled(id, status)) return false;
  const entry = manifest?.extras?.find(extra => extra.id === id);
  return packHasUpdate(status.extraHashes?.[id], status.extraContentHashes?.[id], entry);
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

export async function downloadPackNative(id, url, sha256 = '', onProgress = null, version = '', { clearCaches = true } = {}) {
  if (!isNativePacks()) return Promise.reject(new Error('Native pack bridge unavailable on PC'));
  const res = await callNativeCb('Download failed', cb =>
    window.RezelosNative.downloadPack(String(id), String(url), String(sha256 || ''), String(version || ''), cb), onProgress);
  if (clearCaches) window.__clearPackCaches?.();
  return res;
}

export async function downloadAllPacks(items, { baseUrl = getPackBaseUrl(), concurrency = 3, onProgress = null } = {}) {
  if (!isNativePacks()) return Promise.reject(new Error('Native pack bridge unavailable on PC'));
  if (!items?.length) return { succeeded: [], failed: [] };
  const base = baseUrl.replace(/\/+$/, '') + '/';
  const weights = items.map(it => Math.max(1, Number(it.entry?.bytes) || 1048576));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const totalBytes = items.reduce((a, it) => a + (Number(it.entry?.bytes) || 0), 0);
  const pcts = new Array(items.length).fill(0);
  const succeeded = [], failed = [];
  let next = 0, done = 0, active = 0;

  const report = () => {
    const weighted = pcts.reduce((sum, p, i) => sum + p * weights[i], 0) / totalWeight;
    const mb = b => (b / 1048576).toFixed(1);
    const doneBytes = pcts.reduce((sum, p, i) => sum + ((Number(items[i].entry?.bytes) || 0) * Math.min(100, p) / 100), 0);
    const sizeText = totalBytes > 0 ? ` · ${mb(doneBytes)} / ${mb(totalBytes)} MB` : '';
    onProgress?.(weighted, `${active} active · ${done}/${items.length} done${sizeText}`);
  };

  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      const it = items[i];
      active++;
      report();
      try {
        await downloadPackNative(it.id, base + it.entry.file, it.entry.sha256, pct => {
          pcts[i] = Math.max(pcts[i], Math.min(100, Number(pct) || 0));
          report();
        }, it.entry.version || '', { clearCaches: false });
        pcts[i] = 100;
        succeeded.push(it);
      } catch (error) {
        pcts[i] = 100;
        failed.push({ ...it, error });
      } finally {
        active--;
        done++;
        report();
      }
    }
  };

  report();
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  if (succeeded.length) window.__clearPackCaches?.();
  return { succeeded, failed };
}

export function installApkNative(url, sha256 = '', onProgress = null) {
  if (!window.RezelosNative?.downloadAndInstallApk) return Promise.reject(new Error('APK self-update unavailable'));
  if (!flushActiveSave()) return Promise.reject(new Error('Could not save progress. Check free space and retry.'));
  return callNativeCb('APK update failed', cb =>
    window.RezelosNative.downloadAndInstallApk(String(url), String(sha256 || ''), cb), onProgress);
}

export async function importZipNative(onProgress = null) {
  if (!window.RezelosNative?.importPack) return Promise.reject(new Error('Native zip import unavailable on PC'));
  const res = await callNativeCb('Import failed', cb => window.RezelosNative.importPack(cb), onProgress);
  window.__clearPackCaches?.();
  return res;
}
