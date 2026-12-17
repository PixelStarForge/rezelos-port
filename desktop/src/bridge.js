(() => {
  if (typeof window === 'undefined' || window.RezelosNative) return;

  function syncGet(url, fallback) {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) return xhr.responseText;
    } catch (_) {}
    return fallback;
  }

  let statusObj = {};
  try {
    statusObj = JSON.parse(syncGet('/api/native/status', '{}'));
  } catch (_) {}
  let userDataCache = syncGet('/api/native/userdata', '{}') || '{}';
  let writeChain = Promise.resolve();
  let statusChain = Promise.resolve();

  function refreshStatusSync() {
    try {
      const raw = syncGet('/api/native/status', '');
      if (raw) statusObj = JSON.parse(raw);
    } catch (_) {}
  }

  function refreshStatus() {
    statusChain = statusChain
      .then(async () => {
        const res = await fetch('/api/native/status', { cache: 'no-store' });
        if (res.ok) statusObj = await res.json();
      })
      .catch(() => {
        refreshStatusSync();
      });
    return statusChain;
  }

  function invokeCb(cbName, kind, pct, msg) {
    const fn = window[cbName];
    if (typeof fn === 'function') fn(kind, pct, msg);
  }

  async function pollTask(taskId, cbName, onStep = null) {
    while (true) {
      const res = await fetch(`/api/native/task?id=${encodeURIComponent(taskId)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Task status HTTP ${res.status}`);
      const task = await res.json();
      if (task.state === 'done') {
        await refreshStatus();
        if (onStep) return task.message || '';
        invokeCb(cbName, 'done', 100, task.message || '');
        return;
      }
      if (task.state === 'error') {
        if (onStep) throw new Error(task.message || 'Task failed');
        invokeCb(cbName, 'error', task.pct || 0, task.message || 'Task failed');
        return;
      }
      if (onStep) onStep(task.pct || 0, task.message || '');
      else invokeCb(cbName, 'progress', task.pct || 0, task.message || '');
      await new Promise(r => setTimeout(r, 150));
    }
  }

  window.RezelosNative = {
    isDesktop: true,
    isLocalPublic: !!statusObj.isLocalPublic,

    readUserData() {
      return userDataCache;
    },

    writeUserData(jsonStr) {
      const next = typeof jsonStr === 'string' && jsonStr.length ? jsonStr : '{}';
      userDataCache = next;
      writeChain = writeChain
        .then(() => fetch('/api/native/userdata', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: next,
          keepalive: true,
        }))
        .catch(() => {});
      return true;
    },

    flushUserData() {
      const payload = userDataCache || '{}';
      try {
        if (navigator.sendBeacon) {
          const ok = navigator.sendBeacon('/api/native/userdata', new Blob([payload], { type: 'application/json' }));
          if (ok) return true;
        }
      } catch (_) {}
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/native/userdata', false);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(payload);
        return xhr.status >= 200 && xhr.status < 300;
      } catch (_) {
        return false;
      }
    },

    getStatus() {
      return JSON.stringify(statusObj);
    },

    fetchText(url, cbName) {
      fetch(`/api/native/proxy?url=${encodeURIComponent(url)}`, { cache: 'no-store' })
        .then(async res => {
          const text = await res.text();
          if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
          invokeCb(cbName, 'done', 100, text);
        })
        .catch(err => invokeCb(cbName, 'error', 0, String(err && err.message ? err.message : err)));
    },

    downloadPack(id, url, sha256, version, cbName) {
      fetch('/api/native/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: String(id || ''), url: String(url || ''), sha256: String(sha256 || ''), version: String(version || '') }),
      })
        .then(async res => {
          if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);
          const { taskId } = await res.json();
          await pollTask(taskId, cbName);
        })
        .catch(err => invokeCb(cbName, 'error', 0, String(err && err.message ? err.message : err)));
    },

    importPack(cbName) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.zip,application/zip';
      input.multiple = true;
      input.style.display = 'none';
      document.body.appendChild(input);
      const cleanup = () => input.remove();

      input.addEventListener('cancel', () => {
        cleanup();
        invokeCb(cbName, 'error', 0, 'Cancelled');
      });

      input.addEventListener('change', async () => {
        const files = Array.from(input.files || []);
        cleanup();
        if (!files.length) {
          invokeCb(cbName, 'error', 0, 'No file selected');
          return;
        }
        try {
          let lastId = 'ok';
          for (let idx = 0; idx < files.length; idx++) {
            const file = files[idx];
            const prefix = files.length > 1 ? `[${idx + 1}/${files.length}] ` : '';
            const basePct = (idx / files.length) * 100;
            const span = 100 / files.length;
            invokeCb(cbName, 'progress', Math.max(1, Math.round(basePct)), `${prefix}Importing ${file.name}...`);
            const res = await fetch('/api/native/import', {
              method: 'POST',
              headers: { 'Content-Type': 'application/zip' },
              body: file,
            });
            if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);
            const { taskId } = await res.json();
            lastId = await pollTask(taskId, cbName, (pct, msg) => {
              const overall = Math.min(99, Math.round(basePct + (pct / 100) * span));
              invokeCb(cbName, 'progress', overall, `${prefix}${msg || file.name}`);
            });
          }
          invokeCb(cbName, 'done', 100, lastId);
        } catch (err) {
          invokeCb(cbName, 'error', 0, String(err && err.message ? err.message : err));
        }
      });

      input.click();
    },
  };
})();
