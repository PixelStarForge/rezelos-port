package com.rezelos.en;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends AppCompatActivity {
    private static final String ORIGIN_HOST = "appassets.androidplatform.net";
    private static final String ORIGIN_URL = "https://" + ORIGIN_HOST + "/";
    private static final Pattern RANGE_RE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private static final Pattern CH_FILE_RE = Pattern.compile("^ch(\\d+)_s\\d+\\.json$");

    private WebView webView;
    private File packsDir;
    private File stateFile;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private String pendingImportCb = null;

    private final ActivityResultLauncher<Intent> pickZipLauncher = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(),
        res -> {
            String cb = pendingImportCb;
            pendingImportCb = null;
            if (cb == null) return;
            if (res.getResultCode() != Activity.RESULT_OK || res.getData() == null || res.getData().getData() == null) {
                emitCb(cb, "error", 0, "Cancelled");
                return;
            }
            Uri uri = res.getData().getData();
            io.execute(() -> {
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    if (in == null) throw new IOException("Cannot open file");
                    extractZipStream(in, -1, cb);
                    refreshInstalledState(null);
                    emitCb(cb, "done", 100, "ok");
                } catch (Exception e) {
                    emitCb(cb, "error", 0, e.getMessage());
                }
            });
        }
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        packsDir = new File(getFilesDir(), "packs");
        packsDir.mkdirs();
        stateFile = new File(packsDir, ".status.json");

        webView = new WebView(this);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        setContentView(webView);
        hideSystemUI();

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        webView.addJavascriptInterface(new NativeBridge(), "RezelosNative");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                Log.w("RezelosWeb", cm.messageLevel() + " [" + cm.sourceId() + ":" + cm.lineNumber() + "] " + cm.message());
                return true;
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u == null || !ORIGIN_HOST.equals(u.getHost())) return null;
                String rel = u.getPath();
                if (rel == null || rel.equals("/") || rel.isEmpty()) rel = "index.html";
                else rel = rel.replaceFirst("^/+", "");
                if (rel.contains("..")) return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null, null);
                try {
                    return servePath(rel, req.getRequestHeaders());
                } catch (IOException e) {
                    Log.w("RezelosWeb", "404 " + rel + ": " + e.getMessage());
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
                }
            }
        });
        webView.loadUrl(ORIGIN_URL);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUI();
    }

    private void hideSystemUI() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onBackPressed() {
        webView.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}))", null);
    }

    private WebResourceResponse servePath(String rel, Map<String, String> reqHeaders) throws IOException {
        // Priority 1: patch_en.zip overrides (packs/dist/ or packs/public/)
        File f = new File(packsDir, "dist/" + rel);
        if (!f.isFile()) f = new File(packsDir, "public/" + rel);
        if (!f.isFile()) f = new File(packsDir, rel);

        String mime = guessMime(rel);
        String rangeHeader = null;
        if (reqHeaders != null) {
            for (Map.Entry<String, String> e : reqHeaders.entrySet()) {
                if ("range".equalsIgnoreCase(e.getKey())) { rangeHeader = e.getValue(); break; }
            }
        }

        if (f.isFile()) {
            return buildFileResponse(f, mime, rangeHeader);
        }

        // Priority 2: APK assets/public/<rel>
        String assetPath = "public/" + rel;
        try {
            AssetFileDescriptor afd = getAssets().openFd(assetPath);
            long size = afd.getLength();
            if (rangeHeader != null) {
                long[] se = parseRange(rangeHeader, size);
                if (se == null) {
                    afd.close();
                    Map<String, String> h = Map.of("Content-Range", "bytes */" + size);
                    return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", h, null);
                }
                InputStream in = afd.createInputStream();
                skipFully(in, se[0]);
                return partialResp(mime, se[0], se[1], size, new BoundedInputStream(in, se[1] - se[0] + 1));
            }
            Map<String, String> h = Map.of("Accept-Ranges", "bytes", "Content-Length", String.valueOf(size));
            return new WebResourceResponse(mime, null, 200, "OK", h, afd.createInputStream());
        } catch (IOException compressedAsset) {
            InputStream in = getAssets().open(assetPath);
            if (rangeHeader != null) {
                byte[] all = in.readAllBytes();
                in.close();
                long[] se = parseRange(rangeHeader, all.length);
                if (se == null) {
                    return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", Map.of("Content-Range", "bytes */" + all.length), null);
                }
                int len = (int) (se[1] - se[0] + 1);
                return partialResp(mime, se[0], se[1], all.length, new ByteArrayInputStream(all, (int) se[0], len));
            }
            return new WebResourceResponse(mime, null, 200, "OK", Map.of("Accept-Ranges", "bytes"), in);
        }
    }

    private WebResourceResponse buildFileResponse(File f, String mime, String rangeHeader) throws IOException {
        long size = f.length();
        if (rangeHeader != null) {
            long[] se = parseRange(rangeHeader, size);
            if (se == null) {
                return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", Map.of("Content-Range", "bytes */" + size), null);
            }
            RandomAccessFile raf = new RandomAccessFile(f, "r");
            raf.seek(se[0]);
            InputStream sub = new BoundedInputStream(new FileInputStream(raf.getFD()) {
                @Override public void close() throws IOException { super.close(); raf.close(); }
            }, se[1] - se[0] + 1);
            return partialResp(mime, se[0], se[1], size, sub);
        }
        Map<String, String> h = Map.of("Accept-Ranges", "bytes", "Content-Length", String.valueOf(size));
        return new WebResourceResponse(mime, null, 200, "OK", h, new FileInputStream(f));
    }

    private WebResourceResponse partialResp(String mime, long start, long end, long size, InputStream data) {
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        h.put("Content-Range", "bytes " + start + "-" + end + "/" + size);
        h.put("Content-Length", String.valueOf(end - start + 1));
        return new WebResourceResponse(mime, null, 206, "Partial Content", h, data);
    }

    private static long[] parseRange(String header, long size) {
        Matcher m = RANGE_RE.matcher(header);
        if (!m.find() || size <= 0) return null;
        long start, end;
        String g1 = m.group(1), g2 = m.group(2);
        if (!g1.isEmpty()) {
            start = Long.parseLong(g1);
            end = !g2.isEmpty() ? Math.min(Long.parseLong(g2), size - 1) : size - 1;
        } else if (!g2.isEmpty()) {
            start = Math.max(0, size - Long.parseLong(g2));
            end = size - 1;
        } else {
            return null;
        }
        if (start >= size || start > end) return null;
        return new long[]{start, end};
    }

    private static void skipFully(InputStream in, long n) throws IOException {
        while (n > 0) {
            long s = in.skip(n);
            if (s <= 0) {
                if (in.read() < 0) break;
                n--;
            } else n -= s;
        }
    }

    private static String guessMime(String rel) {
        int dot = rel.lastIndexOf('.');
        String ext = dot >= 0 ? rel.substring(dot).toLowerCase() : "";
        switch (ext) {
            case ".html": return "text/html";
            case ".js": case ".mjs": return "application/javascript";
            case ".css": return "text/css";
            case ".json": return "application/json";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".webp": return "image/webp";
            case ".svg": return "image/svg+xml";
            case ".ogg": return "audio/ogg";
            case ".mp3": return "audio/mpeg";
            case ".wav": return "audio/wav";
            case ".webm": return "video/webm";
            case ".mp4": return "video/mp4";
            case ".fnt": case ".xml": return "text/xml";
            case ".wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    private void emitCb(String cb, String ev, double val, String msg) {
        String safe = JSONObject.quote(msg == null ? "" : msg);
        String js = "window[" + JSONObject.quote(cb) + "]&&window[" + JSONObject.quote(cb) + "]("
            + JSONObject.quote(ev) + "," + val + "," + safe + ")";
        main.post(() -> webView.evaluateJavascript(js, null));
    }

    private void extractZipStream(InputStream in, long totalBytes, String cb) throws IOException {
        byte[] buf = new byte[65536];
        long readBytes = 0;
        long lastEmit = 0;
        int files = 0;
        String canonBase = packsDir.getCanonicalPath() + File.separator;
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(in))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;
                files++;
                File out = new File(packsDir, entry.getName());
                if (!out.getCanonicalPath().startsWith(canonBase)) throw new IOException("Bad zip path");
                File parent = out.getParentFile();
                if (parent != null) parent.mkdirs();
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    int n;
                    while ((n = zis.read(buf)) > 0) {
                        fos.write(buf, 0, n);
                        readBytes += n;
                    }
                }
                long now = System.currentTimeMillis();
                if (now - lastEmit > 150) {
                    lastEmit = now;
                    double pct = totalBytes > 0 ? Math.min(99.0, 72.0 + (readBytes * 27.0) / totalBytes) : 85.0;
                    emitCb(cb, "progress", pct, "Unpacking... (" + files + " files)");
                }
            }
        }
        emitCb(cb, "progress", 99.0, "Finalizing (" + files + " files)...");
    }

    private JSONObject refreshInstalledState(String patchVer) {
        Set<Integer> chapters = new HashSet<>();
        // Scan bundled APK scenario files
        try {
            String[] bundled = getAssets().list("public/data/scenario");
            if (bundled != null) {
                for (String f : bundled) {
                    Matcher m = CH_FILE_RE.matcher(f);
                    if (m.matches()) chapters.add(Integer.parseInt(m.group(1)));
                }
            }
        } catch (IOException ignored) {}
        // Scan downloaded packs scenario files
        for (File dir : new File[]{new File(packsDir, "data/scenario"), new File(packsDir, "public/data/scenario")}) {
            File[] files = dir.listFiles();
            if (files != null) {
                for (File f : files) {
                    Matcher m = CH_FILE_RE.matcher(f.getName());
                    if (m.matches()) chapters.add(Integer.parseInt(m.group(1)));
                }
            }
        }
        JSONObject st = new JSONObject();
        try {
            if (stateFile.isFile()) st = new JSONObject(new String(java.nio.file.Files.readAllBytes(stateFile.toPath()), StandardCharsets.UTF_8));
        } catch (Exception ignored) {}
        try {
            JSONArray arr = new JSONArray();
            for (int id : chapters) arr.put(id);
            st.put("installed", arr);
            if (patchVer != null) st.put("patchVersion", patchVer);
            try (FileOutputStream fos = new FileOutputStream(stateFile)) {
                fos.write(st.toString().getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {}
        return st;
    }

    public class NativeBridge {
        @JavascriptInterface
        public String getStatus() {
            return refreshInstalledState(null).toString();
        }

        private HttpURLConnection openFollowingRedirects(String urlStr) throws IOException {
            String cur = urlStr;
            for (int hop = 0; hop < 6; hop++) {
                HttpURLConnection conn = (HttpURLConnection) new URL(cur).openConnection();
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("User-Agent", "RezelosEN-Android/1.0");
                int code = conn.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_PERM || code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == 303 || code == 307 || code == 308) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    if (loc == null || loc.isEmpty()) throw new IOException("Redirect without Location");
                    cur = new URL(new URL(cur), loc).toString();
                    continue;
                }
                if (code < 200 || code >= 300) {
                    conn.disconnect();
                    throw new IOException("HTTP " + code);
                }
                return conn;
            }
            throw new IOException("Too many redirects");
        }

        @JavascriptInterface
        public void fetchText(String urlStr, String cb) {
            io.execute(() -> {
                try {
                    HttpURLConnection conn = openFollowingRedirects(urlStr);
                    byte[] data;
                    try (InputStream in = conn.getInputStream()) {
                        data = in.readAllBytes();
                    } finally {
                        conn.disconnect();
                    }
                    emitCb(cb, "done", 100, new String(data, StandardCharsets.UTF_8));
                } catch (Exception e) {
                    emitCb(cb, "error", 0, e.getMessage());
                }
            });
        }

        @JavascriptInterface
        public void downloadPack(String id, String urlStr, String expectedSha256, String cb) {
            io.execute(() -> {
                File tmp = new File(getCacheDir(), "dl_" + id + ".zip");
                try {
                    emitCb(cb, "progress", 0.0, "Connecting...");
                    HttpURLConnection conn = openFollowingRedirects(urlStr);
                    long total = conn.getContentLengthLong();
                    MessageDigest md = MessageDigest.getInstance("SHA-256");
                    byte[] buf = new byte[65536];
                    long got = 0;
                    try (InputStream in = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(tmp)) {
                        int n;
                        long lastEmit = 0;
                        while ((n = in.read(buf)) > 0) {
                            fos.write(buf, 0, n);
                            md.update(buf, 0, n);
                            got += n;
                            long now = System.currentTimeMillis();
                            if (now - lastEmit > 150) {
                                lastEmit = now;
                                double gotMb = got / (1024.0 * 1024.0);
                                double pct = total > 0 ? Math.min(70.0, (got * 70.0) / total) : 35.0;
                                String msg = total > 0
                                    ? String.format(java.util.Locale.US, "Downloading %.1f / %.1f MB", gotMb, total / (1024.0 * 1024.0))
                                    : String.format(java.util.Locale.US, "Downloading %.1f MB...", gotMb);
                                emitCb(cb, "progress", pct, msg);
                            }
                        }
                    } finally {
                        conn.disconnect();
                    }
                    if (expectedSha256 != null && !expectedSha256.isEmpty()) {
                        emitCb(cb, "progress", 71.0, "Verifying checksum...");
                        StringBuilder sb = new StringBuilder();
                        for (byte b : md.digest()) sb.append(String.format("%02x", b));
                        if (!sb.toString().equalsIgnoreCase(expectedSha256)) throw new IOException("SHA-256 mismatch");
                    }
                    emitCb(cb, "progress", 72.0, "Unpacking files...");
                    try (InputStream zin = new FileInputStream(tmp)) {
                        extractZipStream(zin, got, cb);
                    }
                    refreshInstalledState("patch".equals(id) ? id : null);
                    emitCb(cb, "done", 100, "ok");
                } catch (Exception e) {
                    emitCb(cb, "error", 0, e.getMessage());
                } finally {
                    tmp.delete();
                }
            });
        }

        @JavascriptInterface
        public void importPack(String cb) {
            main.post(() -> {
                pendingImportCb = cb;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/octet-stream"});
                pickZipLauncher.launch(intent);
            });
        }
    }

    private static class BoundedInputStream extends InputStream {
        private final InputStream in;
        private long left;
        BoundedInputStream(InputStream in, long len) { this.in = in; this.left = len; }
        @Override public int read() throws IOException {
            if (left <= 0) return -1;
            int b = in.read();
            if (b >= 0) left--;
            return b;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int n = in.read(b, off, (int) Math.min(len, left));
            if (n > 0) left -= n;
            return n;
        }
        @Override public void close() throws IOException { in.close(); }
    }
}
