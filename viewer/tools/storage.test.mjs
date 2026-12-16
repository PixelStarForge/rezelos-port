import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_KEY as S, PROGRESS_KEY as P, SETTINGS_KEY as T, STORE_URL_KEY as U,
  reconcileSaves, reconcileProgress, reconcileUserData, hydrateStorage, readStorage, writeStorage, flushStorage, batchStorage,
} from '../src/shell/storage.js';
import { installApkNative } from '../src/packs.js';

const slot = (line, time = 10) => ({ section: 1, line, time, thumb: 'jpeg'.repeat(100) });

function local(data = {}) {
  const map = new Map(Object.entries(data).map(([k, v]) => [k, k === U ? v : JSON.stringify(v)]));
  return {
    getItem: k => map.get(k) ?? null,
    setItem(k, v) {
      const next = new Map(map).set(k, v);
      if ([...next.values()].join('').length > this.limit) throw new DOMException('full', 'QuotaExceededError');
      map.set(k, v);
    },
    json(k) { return JSON.parse(this.getItem(k)); },
  };
}

function android(data = {}) {
  return {
    disk: data, pending: null,
    readUserData() { return JSON.stringify(this.disk); },
    writeUserData(json) { this.pending = JSON.parse(json); },
    flushUserData() {
      if (this.pending) this.disk = this.pending;
      this.pending = null;
      return true;
    },
  };
}

function start(ls, bridge) {
  hydrateStorage({ ls, bridge, force: true });
  return { ls, bridge };
}

test('save slots reconcile individually, retaining thumbnails and ignoring invalid entries', () => {
  const a = slot(1), b = slot(2, 20);
  assert.deepEqual(reconcileSaves({ auto: a, s1: { ...a, thumb: null }, s2: b, bad: {} },
    { auto: b, s1: a, s2: a, s3: a }), { auto: b, s1: a, s2: b, s3: a });
  assert.deepEqual(reconcileSaves({}, { auto: a }), { auto: a });
  assert.equal(reconcileSaves({ auto: { ...a, _rev: 2 } }, { auto: { ...b, _rev: 1 } }).auto.line, 1);
});

test('progress accumulates across clock skew, including key-only and route-only records', () => {
  const old = { cleared: { a: true }, keys: { k: true }, seen: { x: true }, scenes: { a: [1, 2] },
    routes: { a: ['A'] }, last: { section: 1 }, _updatedAt: 10 };
  const fresh = { cleared: { b: true }, scenes: { a: [2, 3] }, routes: { a: ['B'] }, _updatedAt: 90 };
  for (const p of [reconcileProgress(old, fresh), reconcileProgress(fresh, old)]) {
    assert.deepEqual(p.cleared, { a: true, b: true });
    assert.deepEqual(p.keys, old.keys);
    assert.deepEqual(p.seen, old.seen);
    assert.deepEqual([...p.scenes.a].sort(), [1, 2, 3]);
    assert.deepEqual([...p.routes.a].sort(), ['A', 'B']);
    assert.deepEqual(p.last, old.last);
  }
  for (const key of ['keys', 'routes']) {
    assert.deepEqual(reconcileProgress({ _updatedAt: 999 }, { [key]: old[key] })[key], old[key]);
  }
});

test('empty local data cannot replace a populated backup, even on subsequent writes', () => {
  const backup = { [S]: { auto: slot(8) }, [P]: { keys: { k: true } }, [T]: { voice: 0.5 }, [U]: 'url/' };
  const empty = { [S]: {}, [P]: { cleared: {}, seen: {}, _updatedAt: 999 }, [T]: {} };
  const { merged } = reconcileUserData(empty, backup);
  assert.deepEqual(merged[T], backup[T]);
  assert.equal(merged[U], backup[U]);
  const opts = start(local(empty), android(backup));
  for (const k of [S, P, T]) writeStorage(k, empty[k], opts);
  flushStorage(true, opts.bridge);
  assert.deepEqual(opts.bridge.disk[S], backup[S]);
  assert.deepEqual(opts.bridge.disk[P].keys, backup[P].keys);
  assert.deepEqual(opts.bridge.disk[T], backup[T]);
});

test('Android submits every line before returning and keeps full thumbnails only in native state', () => {
  const opts = start(local({ [S]: { s1: slot(1) } }), android());
  for (const line of [2, 3]) {
    writeStorage(S, { auto: slot(line, line) }, opts);
    assert.equal(opts.bridge.pending[S].auto.line, line);
    assert.equal(opts.bridge.pending[S].s1.thumb, slot(1).thumb);
    assert.ok(!opts.ls.json(S).auto.thumb);
  }
  writeStorage(P, { keys: { earned: true } }, opts);
  assert.ok(opts.bridge.pending[P].keys.earned);
  flushStorage(true, opts.bridge);
  const cold = start(local(), opts.bridge);
  assert.equal(readStorage(S, {}, cold).auto.line, 3);
  assert.ok(readStorage(P, {}, cold).keys.earned);
});

test('quota for progress, settings and URL can be reclaimed from PC thumbnails', () => {
  for (const [key, value] of [[P, { keys: { a: true } }], [T, { bgm: 0.2 }], [U, 'url/']]) {
    const opts = start(local({ [S]: { s1: slot(1) } }), null);
    assert.ok(opts.ls.json(S).s1.thumb);
    opts.ls.limit = 300;
    assert.ok(writeStorage(key, value, opts));
    assert.equal(opts.ls.json(S).s1.line, 1);
    assert.ok(!opts.ls.json(S).s1.thumb);
    if (key === U) assert.equal(opts.ls.getItem(key), value);
    else for (const [field, expected] of Object.entries(value)) assert.deepEqual(opts.ls.json(key)[field], expected);
  }
});

test('failed local writes never outrank the Android snapshot on reads or restart', () => {
  const ls = local({ [P]: { cleared: { a: true } }, [T]: { voice: 0 }, [U]: 'old/' });
  ls.limit = 1;
  const opts = start(ls, android());
  writeStorage(P, { cleared: { b: true } }, opts);
  writeStorage(T, { voice: 1 }, opts);
  writeStorage(U, 'new/', opts);
  flushStorage(true, opts.bridge);
  for (let i = 0; i < 2; i++) {
    const p = readStorage(P, {}, opts);
    assert.deepEqual(p.cleared, { a: true, b: true });
    p.cleared.b = false;
    assert.ok(readStorage(P, {}, opts).cleared.b);
    assert.equal(readStorage(T, {}, opts).voice, 1);
    assert.equal(readStorage(U, '', opts), 'new/');
    start(ls, opts.bridge);
  }
});

test('reset wins over stale copies in either direction, without erasing manual saves or later gameplay', () => {
  const before = { [P]: { keys: { k: true }, _updatedAt: 99999 }, [S]: { auto: slot(5, 99999), s1: slot(1) } };
  const reset = { [P]: { cleared: {}, keys: {}, _reset: 1, _updatedAt: 1 }, [S]: {} };
  for (const [a, b] of [[before, reset], [reset, before]]) {
    const { merged } = reconcileUserData(a, b);
    assert.deepEqual(merged[P].keys, {});
    assert.ok(!merged[S].auto);
    assert.deepEqual(merged[S].s1, slot(1));
  }
  const opts = start(local(before), android(before));
  writeStorage(P, reset[P], { ...opts, immediate: true });
  assert.ok(!opts.bridge.disk[S].auto);
  writeStorage(S, { auto: { ...slot(9), _reset: 1 } }, { ...opts, immediate: true });
  const after = reconcileUserData(before, opts.bridge.disk).merged;
  assert.equal(after[S].auto.line, 9);
  assert.ok(after[S].s1);
});

test('write exceptions retry and explicit native flush failure is reported', () => {
  const opts = start(local(), android());
  const write = opts.bridge.writeUserData;
  opts.bridge.writeUserData = () => { throw new Error('busy'); };
  writeStorage(S, { auto: slot(1) }, opts);
  assert.equal(flushStorage(true, opts.bridge), false);
  opts.bridge.writeUserData = write;
  assert.equal(flushStorage(true, opts.bridge), true);
  assert.equal(opts.bridge.disk[S].auto.line, 1);
  opts.bridge.flushUserData = () => false;
  assert.equal(flushStorage(true, opts.bridge), false);
});

test('APK install snapshots the shell and waits for native flush, cancelling on failure', async t => {
  const bridge = android();
  const opts = start(local(), bridge);
  let installed = 0;
  globalThis.window = { RezelosNative: bridge, viewer: { shell: { flushSave() {
    writeStorage(S, { auto: slot(7) }, opts);
    return flushStorage(true, bridge);
  } } } };
  t.after(() => { delete globalThis.window; });
  bridge.downloadAndInstallApk = (url, sha, cb) => {
    assert.equal(bridge.disk[S].auto.line, 7);
    installed++;
    window[cb]('done');
  };
  await installApkNative('url');
  bridge.flushUserData = () => false;
  await assert.rejects(installApkNative('url'));
  assert.equal(installed, 1);
});

test('one synchronous submission includes both the line and its unlocks', () => {
  const opts = start(local(), android());
  const writes = [];
  opts.bridge.writeUserData = json => writes.push(JSON.parse(json));
  batchStorage(() => {
    writeStorage(S, { auto: slot(4) }, opts);
    writeStorage(P, { keys: { reward: true } }, opts);
    writeStorage(P, { scenes: { 1: [2] } }, opts);
  }, opts.bridge);
  assert.equal(writes.length, 1);
  assert.equal(writes[0][S].auto.line, 4);
  assert.ok(writes[0][P].keys.reward);
  assert.deepEqual(writes[0][P].scenes[1], [2]);
});

test('a temporary native read error never backfills an empty profile over a real backup', () => {
  const bridge = android({ [S]: { auto: slot(2) }, [P]: { keys: { earned: true } } });
  const read = bridge.readUserData;
  bridge.readUserData = () => null;
  const opts = start(local(), bridge);
  writeStorage(P, { last: { chapter: 2 } }, opts);
  assert.equal(bridge.pending, null);
  assert.equal(flushStorage(true, bridge), false);
  bridge.readUserData = read;
  assert.ok(flushStorage(true, bridge));
  assert.equal(bridge.disk[S].auto.line, 2);
  assert.ok(bridge.disk[P].keys.earned);
  assert.equal(bridge.disk[P].last.chapter, 2);
});

test('corrupt JSON can be repaired from valid local slots, including on older void-returning bridges', () => {
  const bridge = android();
  bridge.readUserData = () => '{bad json';
  const flush = bridge.flushUserData;
  bridge.flushUserData = () => { flush.call(bridge); };
  start(local({ [S]: { auto: slot(2) } }), bridge);
  assert.equal(bridge.disk[S].auto.line, 2);
  assert.ok(flushStorage(true, bridge));
});

test('visibility and pagehide snapshot the shell and can flush before it exists', async t => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const bridge = window.RezelosNative = android();
  const storage = await import('../src/shell/storage.js?lifecycle');
  storage.writeStorage(P, { cleared: { a: true } }, { ls: null, bridge });
  window.dispatchEvent(new Event('pagehide'));
  assert.ok(bridge.disk[P].cleared.a);
  let line = 0;
  window.viewer = { shell: { flushSave() {
    storage.writeStorage(S, { auto: slot(++line) }, { ls: null, bridge, immediate: true });
    return true;
  } } };
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(line, 0);
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(bridge.disk[S].auto.line, 1);
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(bridge.disk[S].auto.line, 2);
});

test('PC saves and loads from localStorage without a bridge, dropping oldest JPEGs first', () => {
  const opts = start(local(), null);
  opts.ls.limit = 750;
  const saves = { auto: slot(7, 30), s1: slot(1, 10) };
  assert.ok(writeStorage(S, saves, opts));
  const loaded = readStorage(S, {}, start(opts.ls, null));
  assert.equal(loaded.auto.thumb, saves.auto.thumb);
  assert.equal(loaded.s1.thumb, null);
  assert.equal(loaded.s1.line, 1);
  assert.ok(saves.s1.thumb);
});

test('PC retains the latest in-memory value if local storage stops accepting writes', () => {
  const opts = start(local({ [T]: { voice: 0 } }), null);
  opts.ls.limit = 1;
  assert.equal(writeStorage(T, { voice: 1 }, opts), false);
  assert.equal(readStorage(T, {}, opts).voice, 1);
  opts.ls.limit = 1000;
  assert.equal(writeStorage(T, { voice: 0.5 }, opts), true);
  assert.equal(opts.ls.json(T).voice, 0.5);
});

test('a recovered native backup is read before constructing the shell', () => {
  const bridge = android({ [S]: { auto: slot(42) } });
  const read = bridge.readUserData;
  bridge.readUserData = () => null;
  const opts = start(local(), bridge);
  bridge.readUserData = read;
  assert.equal(readStorage(S, {}, opts).auto.line, 42);
});
