package com.rezelos.en;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.provider.Settings;
import android.util.AtomicFile;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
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
import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.TreeMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.CRC32;
import java.util.zip.ZipFile;

public class MainActivity extends AppCompatActivity {
    private static final String ORIGIN_HOST = "appassets.androidplatform.net";
    private static final String ORIGIN_URL = "https://" + ORIGIN_HOST + "/";
    private static final Pattern RANGE_RE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private static final Pattern CH_FILE_RE = Pattern.compile("^ch(\\d+)_s\\d+\\.json$");

    // Older patches return undefined on success. A missing shell is not a checkpoint.
    private static final String FLUSH_SAVE_JS =
        "!!window.viewer?.shell?.flushSave && window.viewer.shell.flushSave() !== false";

    private WebView webView;
    private View splashOverlay;
    private boolean splashMinElapsed = false;
    private boolean pageFinished = false;
    private boolean splashDismissed = false;
    private File packsDir;
    private AtomicFile stateFile;
    private AtomicFile userDataFile;
    private final ExecutorService io = Executors.newFixedThreadPool(2);
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService packIo = Executors.newFixedThreadPool(3);
    private final Object installLock = new Object();
    private final ExecutorService userDataIo = Executors.newSingleThreadExecutor();
    private final Object userDataLock = new Object();
    private final Object userDataQueueLock = new Object();
    private String pendingUserDataJson = null;
    private boolean userDataFlushScheduled = false;
    private String pendingImportCb = null;
    private File pendingInstallApk = null;
    private String pendingInstallCb = null;

    private final ActivityResultLauncher<Intent> installPermLauncher = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(),
        res -> {
            File apk = pendingInstallApk;
            String cb = pendingInstallCb;
            pendingInstallApk = null;
            pendingInstallCb = null;
            if (apk == null || !apk.isFile()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                if (cb != null) emitCb(cb, "error", 0, "Install permission denied");
                return;
            }
            launchApkInstaller(apk, cb);
        }
    );

    private final ActivityResultLauncher<Intent> pickZipLauncher = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(),
        res -> {
            String cb = pendingImportCb;
            pendingImportCb = null;
            if (cb == null) return;
            Intent data = res.getData();
            List<Uri> uris = new ArrayList<>();
            if (res.getResultCode() == Activity.RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    for (int i = 0; i < count; i++) {
                        Uri u = data.getClipData().getItemAt(i).getUri();
                        if (u != null) uris.add(u);
                    }
                } else if (data.getData() != null) {
                    uris.add(data.getData());
                }
            }
            if (uris.isEmpty()) {
                emitCb(cb, "error", 0, "Cancelled");
                return;
            }
            packIo.execute(() -> {
                try {
                    for (int idx = 0; idx < uris.size(); idx++) {
                        Uri uri = uris.get(idx);
                        String prefix = uris.size() > 1 ? "[" + (idx + 1) + "/" + uris.size() + "] " : "";
                        File tmp = null;
                        try (InputStream in = getContentResolver().openInputStream(uri)) {
                            if (in == null) throw new IOException("Cannot open file");
                            emitCb(cb, "progress", (idx * 100.0) / uris.size(), prefix + "Reading pack...");
                            tmp = File.createTempFile("import-", ".zip", getCacheDir());
                            MessageDigest md = MessageDigest.getInstance("SHA-256");
                            try (DigestInputStream src = new DigestInputStream(in, md);
                                 FileOutputStream dst = new FileOutputStream(tmp)) {
                                byte[] buf = new byte[65536];
                                int n;
                                while ((n = src.read(buf)) != -1) dst.write(buf, 0, n);
                            }
                            synchronized (installLock) {
                                installPack(tmp, null, hex(md.digest()), "imported", cb);
                            }
                        } finally {
                            if (tmp != null) tmp.delete();
                        }
                    }
                    emitCb(cb, "done", 100, "ok");
                } catch (Exception e) {
                    emitCb(cb, "error", 0, e.getMessage());
                }
            });
        }
    );

    private void cleanupOrphanCache() {
        io.execute(() -> {
            File cache = getCacheDir();
            File[] items = cache.listFiles();
            if (items != null) {
                for (File f : items) {
                    String n = f.getName();
                    if (n.startsWith("download-") || n.startsWith("import-") || n.startsWith("pack-")) {
                        deleteRecursive(f);
                    }
                }
            }
            File upd = new File(cache, "apk_updates");
            if (upd.isDirectory()) deleteRecursive(upd);
        });
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        packsDir = new File(getFilesDir(), "packs");
        packsDir.mkdirs();
        stateFile = new AtomicFile(new File(packsDir, ".status.json"));
        File userDataDir = new File(getFilesDir(), "userdata");
        userDataDir.mkdirs();
        userDataFile = new AtomicFile(new File(userDataDir, "save_state.json"));
        cleanupOrphanCache();
        syncApkUpgradeIfNeeded();

        webView = new WebView(this);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF181326);
        root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Native 1-second launch splash with app icon & title until WebView settles
        FrameLayout splash = new FrameLayout(this);
        splash.setBackgroundColor(0xFF181326);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int sideInset = Math.round(16 * getResources().getDisplayMetrics().density);
        box.setPadding(sideInset, 0, sideInset, 0);
        int dp = (int) (getResources().getDisplayMetrics().density * 140);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        LinearLayout.LayoutParams imgLp = new LinearLayout.LayoutParams(dp, dp);
        imgLp.bottomMargin = (int) (getResources().getDisplayMetrics().density * 18);
        box.addView(logo, imgLp);

        TextView title = new TextView(this);
        title.setText("Re:Zero Lost in Memories");
        title.setTextColor(0xFFFFFFFF);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView sub = new TextView(this);
        sub.setText("English Edition");
        sub.setTextColor(0xFFC6B8E8);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        sub.setGravity(Gravity.CENTER);
        box.addView(sub);

        FrameLayout.LayoutParams boxLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        splash.addView(box, boxLp);
        root.addView(splash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        splashOverlay = splash;

        setContentView(root);
        hideSystemUI();

        main.postDelayed(() -> {
            splashMinElapsed = true;
            maybeDismissSplash();
        }, 1000);
        main.postDelayed(this::dismissSplashNow, 3000);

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
            public void onPageFinished(WebView view, String url) {
                pageFinished = true;
                maybeDismissSplash();
            }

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

    private void maybeDismissSplash() {
        if (splashMinElapsed && pageFinished) dismissSplashNow();
    }

    private void dismissSplashNow() {
        if (splashDismissed || splashOverlay == null) return;
        splashDismissed = true;
        View sp = splashOverlay;
        splashOverlay = null;
        sp.animate().alpha(0f).setDuration(250).withEndAction(() -> {
            ViewGroup parent = (ViewGroup) sp.getParent();
            if (parent != null) parent.removeView(sp);
        }).start();
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            // JS is asynchronous. Drain already submitted lines now, and any
            // final snapshot again when the WebView has actually evaluated it.
            webView.evaluateJavascript(FLUSH_SAVE_JS, ignored -> flushPendingUserData());
        }
        flushPendingUserData();
        super.onPause();
    }

    @Override
    protected void onStop() {
        flushPendingUserData();
        super.onStop();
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
        if (f.isFile()) {
            long total = f.length();
            String rangeHdr = null;
            if (reqHeaders != null) {
                for (Map.Entry<String, String> e : reqHeaders.entrySet()) {
                    if ("range".equalsIgnoreCase(e.getKey())) {
                        rangeHdr = e.getValue();
                        break;
                    }
                }
            }
            if (rangeHdr != null && total > 0) {
                Matcher rm = RANGE_RE.matcher(rangeHdr.trim());
                if (rm.find()) {
                    String s1 = rm.group(1);
                    String s2 = rm.group(2);
                    long start = 0;
                    long end = total - 1;
                    boolean valid = true;
                    if (s1 != null && !s1.isEmpty()) {
                        start = Long.parseLong(s1);
                        if (s2 != null && !s2.isEmpty()) end = Math.min(Long.parseLong(s2), total - 1);
                    } else if (s2 != null && !s2.isEmpty()) {
                        long suffix = Long.parseLong(s2);
                        if (suffix <= 0) valid = false;
                        else start = Math.max(0, total - suffix);
                    } else {
                        valid = false;
                    }
                    if (!valid || start >= total || end < start) {
                        Map<String, String> errHdr = new HashMap<>();
                        errHdr.put("Content-Range", "bytes */" + total);
                        return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", errHdr,
                            new java.io.ByteArrayInputStream(new byte[0]));
                    }
                    long len = end - start + 1;
                    FileInputStream fis = new FileInputStream(f);
                    try {
                        fis.getChannel().position(start);
                    } catch (IOException ex) {
                        fis.close();
                        throw ex;
                    }
                    Map<String, String> hdr = new HashMap<>();
                    hdr.put("Accept-Ranges", "bytes");
                    hdr.put("Content-Range", "bytes " + start + "-" + end + "/" + total);
                    hdr.put("Content-Length", String.valueOf(len));
                    return new WebResourceResponse(mime, null, 206, "Partial Content", hdr,
                        new BoundedInputStream(fis, len));
                }
            }
            Map<String, String> okHdr = new HashMap<>();
            okHdr.put("Accept-Ranges", "bytes");
            okHdr.put("Content-Length", String.valueOf(total));
            return new WebResourceResponse(mime, null, 200, "OK", okHdr, new FileInputStream(f));
        }

        // Priority 2: APK assets/public/<rel>
        return new WebResourceResponse(mime, null, 200, "OK", null, getAssets().open("public/" + rel));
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

    private static String hex(byte[] bytes) {
        StringBuilder hex = new StringBuilder(2 * bytes.length);
        for (byte b : bytes) {
            hex.append(Character.forDigit((b & 0xff) >>> 4, 16));
            hex.append(Character.forDigit(b & 0xf, 16));
        }
        return hex.toString();
    }

    // Use archive contents so Android document providers can rename imported downloads.
    private static String identifyPack(Set<String> paths) throws IOException {
        boolean patch = false, media = false, home = false, gallery = false, baseOnly = false;
        String chapter = null;
        for (String path : paths) {
            if (path.startsWith("dist/") || path.startsWith("public/")) patch = true;
            else media = true;
            if (path.equals("live2d/index.json") || path.startsWith("ui/") || path.startsWith("fonts/")) baseOnly = true;
            if (path.startsWith("voice/home/") || path.startsWith("gallery/thumb/")) home = true;
            if (path.startsWith("gallery/card/") || path.startsWith("gallery/memory/")) gallery = true;
            if (path.startsWith("data/scenario/")) {
                Matcher m = CH_FILE_RE.matcher(path.substring("data/scenario/".length()));
                if (m.matches()) {
                    String id = "ch" + m.group(1);
                    if (chapter != null && !id.equals(chapter)) throw new IOException("Mixed chapter packs");
                    chapter = id;
                }
            }
        }
        if (paths.isEmpty() || (patch && media)) throw new IOException("Invalid pack contents");
        if (patch) return "patch";
        if (chapter != null) return chapter;
        if (baseOnly) return "base";
        if (home) return "extras_home";
        if (gallery) return "gallery";
        return "shared";
    }

    private void installPack(File archive, String requestedId, String sha, String version, String cb) throws Exception {
        // Validate and stage the entire archive before changing any installed files.
        File stage = new File(getCacheDir(), "pack-" + java.util.UUID.randomUUID());
        File incoming = new File(stage, "incoming");
        File backup = new File(stage, "backup");
        try (ZipFile zip = new ZipFile(archive)) {
            TreeMap<String, ZipEntry> entries = new TreeMap<>();
            String prefix = packsDir.getCanonicalPath() + File.separator;
            Enumeration<? extends ZipEntry> all = zip.entries();
            while (all.hasMoreElements()) {
                ZipEntry entry = all.nextElement();
                if (entry.isDirectory()) continue;
                String path = entry.getName();
                if (path.startsWith(".") || path.startsWith("/") || path.contains("\\")
                        || !new File(packsDir, path).getCanonicalPath().equals(prefix + path)
                        || entries.put(path, entry) != null) throw new IOException("Invalid pack path");
            }
            String id = identifyPack(entries.keySet());
            if (requestedId != null && !requestedId.equals(id)) throw new IOException("Unexpected pack contents");
            MessageDigest content = MessageDigest.getInstance("SHA-256");
            MessageDigest fileHash = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[131072];
            CRC32 crc = new CRC32();
            Set<File> seenDirs = new HashSet<>();
            long lastEmit = 0;
            int files = 0;
            for (Map.Entry<String, ZipEntry> record : entries.entrySet()) {
                String path = record.getKey();
                ZipEntry entry = record.getValue();
                File staged = new File(incoming, path);
                File parentDir = staged.getParentFile();
                if (parentDir != null && seenDirs.add(parentDir)) parentDir.mkdirs();
                crc.reset();
                try (InputStream src = zip.getInputStream(entry);
                     java.io.BufferedOutputStream dst = new java.io.BufferedOutputStream(new FileOutputStream(staged), 131072)) {
                    int n;
                    while ((n = src.read(buf)) != -1) {
                        dst.write(buf, 0, n);
                        crc.update(buf, 0, n);
                        fileHash.update(buf, 0, n);
                    }
                }
                if (crc.getValue() != entry.getCrc() || staged.length() != entry.getSize())
                    throw new IOException("Damaged entry: " + path);
                content.update(path.getBytes(StandardCharsets.UTF_8));
                content.update((byte) 0);
                content.update(hex(fileHash.digest()).getBytes(StandardCharsets.US_ASCII));
                content.update((byte) '\n');
                files++;
                long now = System.currentTimeMillis();
                if (now - lastEmit > 150) {
                    lastEmit = now;
                    emitCb(cb, "progress", 72 + 26.0 * files / entries.size(), "Unpacking... (" + files + " files)");
                }
            }
            emitCb(cb, "progress", 99, "Finalizing pack...");
            synchronized (installLock) {
                List<String> moved = new ArrayList<>();
                try {
                    for (String path : entries.keySet()) {
                        File dest = new File(packsDir, path);
                        File old = new File(backup, path);
                        dest.getParentFile().mkdirs();
                        if (dest.exists()) {
                            old.getParentFile().mkdirs();
                            if (!dest.isFile() || !dest.renameTo(old)) throw new IOException("Cannot replace " + path);
                        }
                        moved.add(path);
                        if (!new File(incoming, path).renameTo(dest)) throw new IOException("Cannot install " + path);
                    }
                    refreshInstalledState(id, sha, hex(content.digest()), version);
                } catch (Exception e) {
                    Collections.reverse(moved);
                    for (String path : moved) {
                        File dest = new File(packsDir, path);
                        File old = new File(backup, path);
                        if (old.exists()) old.renameTo(dest);
                        else dest.delete();
                    }
                    throw e;
                }
            }
        } finally {
            deleteRecursive(stage);
        }
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        File[] children = f.listFiles();
        if (children != null) {
            for (File c : children) deleteRecursive(c);
        }
        f.delete();
    }

    private static byte[] readBytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private JSONObject readBundledMeta() {
        try (InputStream in = getAssets().open("public/pack_meta.json")) {
            return new JSONObject(new String(readBytes(in), StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }

    private long getAppVersionCode() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception ignored) {
            return 1L;
        }
    }

    private String getAppVersionName() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName != null ? pi.versionName : "1.0.0-en";
        } catch (Exception ignored) {
            return "1.0.0-en";
        }
    }

    // Clear stale patch_en overlay files when APK itself is upgraded so newer bundled assets/JS take effect.
    private void syncApkUpgradeIfNeeded() {
        try {
            JSONObject st = readStatusFile();
            long curCode = getAppVersionCode();
            String curSha = readBundledMeta().optString("patchSha", "");
            long syncedCode = st.optLong("syncedApkVersion", 0);
            String syncedSha = st.optString("syncedBundledSha", "");
            boolean legacyV1Patch = !st.has("syncedApkVersion") && curCode > 1 && "patch".equals(st.optString("patchVersion", ""));
            if ((syncedCode > 0 && (curCode > syncedCode || (!curSha.isEmpty() && !curSha.equals(syncedSha)))) || legacyV1Patch) {
                deleteRecursive(new File(packsDir, "dist"));
                deleteRecursive(new File(packsDir, "public"));
                st.remove("patchVersion");
                st.remove("patchSha");
                st.put("syncedApkVersion", curCode);
                if (!curSha.isEmpty()) st.put("syncedBundledSha", curSha);
                writeStatusFile(st);
            } else if (!st.has("syncedApkVersion")) {
                st.put("syncedApkVersion", curCode);
                if (!curSha.isEmpty()) st.put("syncedBundledSha", curSha);
                writeStatusFile(st);
            }
        } catch (Exception ignored) {}
    }

    private JSONObject readStatusFile() {
        try {
            return new JSONObject(new String(stateFile.readFully(), StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }

    private void writeAtomicUtf8(AtomicFile target, String content) throws IOException {
        FileOutputStream out = target.startWrite();
        try {
            out.write(content.getBytes(StandardCharsets.UTF_8));
            target.finishWrite(out);
        } catch (IOException e) {
            target.failWrite(out);
            throw e;
        }
    }

    private void writeStatusFile(JSONObject st) throws IOException {
        writeAtomicUtf8(stateFile, st.toString());
    }

    private void queueUserDataWrite(String json) {
        if (json == null || json.isEmpty()) return;
        synchronized (userDataQueueLock) {
            pendingUserDataJson = json;
            if (!userDataFlushScheduled) {
                userDataFlushScheduled = true;
                userDataIo.execute(this::flushPendingUserData);
            }
        }
    }

    private boolean flushPendingUserData() {
        synchronized (userDataLock) {
            while (true) {
                String toWrite;
                synchronized (userDataQueueLock) {
                    toWrite = pendingUserDataJson;
                    pendingUserDataJson = null;
                    if (toWrite == null) {
                        userDataFlushScheduled = false;
                        return true;
                    }
                }
                try {
                    writeAtomicUtf8(userDataFile, toWrite);
                } catch (IOException e) {
                    Log.w("RezelosUserData", "Failed saving userdata", e);
                    synchronized (userDataQueueLock) {
                        // Never discard the last snapshot on ENOSPC. If a newer
                        // one arrived during I/O, drain that one instead.
                        if (pendingUserDataJson != null) continue;
                        pendingUserDataJson = toWrite;
                        userDataFlushScheduled = false;
                        return false;
                    }
                }
            }
        }
    }

    private String readUserDataFile() {
        synchronized (userDataLock) {
            if (!flushPendingUserData()) {
                synchronized (userDataQueueLock) {
                    return pendingUserDataJson;
                }
            }
            try {
                // readFully restores an interrupted AtomicFile write from .bak
                // even when the base file is absent.
                return new String(userDataFile.readFully(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                File base = userDataFile.getBaseFile();
                if (!base.exists() && !new File(base.getPath() + ".bak").exists()) return "{}";
                Log.w("RezelosUserData", "Unable to read userdata", e);
                return null;
            }
        }
    }

    private static JSONObject hashMap(JSONObject state, String key) throws org.json.JSONException {
        JSONObject map = state.optJSONObject(key);
        if (map == null) {
            map = new JSONObject();
            state.put(key, map);
        }
        return map;
    }

    private void launchApkInstaller(File apk, String cb) {
        // The download may have been minimized. Checkpoint again immediately
        // before leaving the app, including after the permission round trip.
        main.post(() -> webView.evaluateJavascript(FLUSH_SAVE_JS, result -> {
            if (!"true".equals(result) || !flushPendingUserData()) {
                if (cb != null) emitCb(cb, "error", 0, "Could not save progress. Check free space and retry.");
                return;
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                    pendingInstallApk = apk;
                    pendingInstallCb = cb;
                    Intent perm = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                    installPermLauncher.launch(perm);
                    return;
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", apk);
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
                if (cb != null) emitCb(cb, "done", 100, "ok");
            } catch (Exception e) {
                if (cb != null) emitCb(cb, "error", 0, e.getMessage());
            }
        }));
    }

    private JSONObject refreshInstalledState(String packId, String sha, String contentSha, String version) throws Exception {
        synchronized (installLock) {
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
        // Scan ONLY chapter-pack media directories (packsDir/data/scenario); never packsDir/public/data/scenario
        // because patch_en.zip extracts scenario JSONs for all translated chapters without their audio/CG media.
        File chScenarioDir = new File(packsDir, "data/scenario");
        File[] files = chScenarioDir.listFiles();
        if (files != null) {
            for (File f : files) {
                Matcher m = CH_FILE_RE.matcher(f.getName());
                if (m.matches()) chapters.add(Integer.parseInt(m.group(1)));
            }
        }
        JSONObject meta = readBundledMeta();
        String bVer = meta.optString("version", "");
        String bSha = meta.optString("patchSha", "");
        JSONObject st = readStatusFile();
        JSONArray arr = new JSONArray();
        List<Integer> sorted = new ArrayList<>(chapters);
        Collections.sort(sorted);
        for (int id : sorted) arr.put(id);
        st.put("installed", arr);

        JSONObject hashes = hashMap(st, "chapterHashes");
        JSONObject contentHashes = hashMap(st, "chapterContentHashes");
        JSONObject extras = hashMap(st, "extraHashes");
        JSONObject extraContent = hashMap(st, "extraContentHashes");
        if (packId != null && packId.startsWith("ch")) {
            String id = String.valueOf(Integer.parseInt(packId.substring(2)));
            hashes.put(id, sha);
            contentHashes.put(id, contentSha);
        } else if ("shared".equals(packId) || "extras_home".equals(packId) || "gallery".equals(packId)) {
            extras.put(packId, sha);
            extraContent.put(packId, contentSha);
        }
        JSONArray extraInstalled = new JSONArray();
        for (String id : new String[]{"shared", "extras_home", "gallery"}) {
            if (extras.has(id)) extraInstalled.put(id);
        }
        st.put("extraInstalled", extraInstalled);

        if ("patch".equals(packId)) {
            st.put("patchVersion", version == null || version.isEmpty() ? "updated" : version);
            st.put("patchSha", sha);
        } else {
            if (st.optString("patchVersion").isEmpty()) st.put("patchVersion", bVer.isEmpty() ? "bundled" : bVer);
            if (st.optString("patchSha").isEmpty() && !bSha.isEmpty()) st.put("patchSha", bSha);
        }
        if (!bVer.isEmpty()) st.put("bundledVersion", bVer);
        if (!bSha.isEmpty()) st.put("bundledPatchSha", bSha);
        st.put("appVersionCode", getAppVersionCode());
        st.put("appVersionName", getAppVersionName());
        if (packId != null) writeStatusFile(st);
        return st;
        }
    }

    public class NativeBridge {
        @JavascriptInterface
        public String readUserData() {
            return readUserDataFile();
        }

        @JavascriptInterface
        public void writeUserData(String json) {
            queueUserDataWrite(json);
        }

        @JavascriptInterface
        public boolean flushUserData() {
            return flushPendingUserData();
        }

        @JavascriptInterface
        public String getStatus() {
            try {
                return refreshInstalledState(null, null, null, null).toString();
            } catch (Exception e) {
                Log.w("RezelosWeb", "Unable to read pack status", e);
                return "{}";
            }
        }

        private HttpURLConnection openFollowingRedirects(String urlStr) throws IOException {
            String cur = urlStr;
            for (int hop = 0; hop < 6; hop++) {
                HttpURLConnection conn = (HttpURLConnection) new URL(cur).openConnection();
                conn.setConnectTimeout(4000);
                conn.setReadTimeout(60000);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("User-Agent", "RezelosEN-Android/" + getAppVersionName());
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
                    throw new HttpStatusException(code);
                }
                return conn;
            }
            throw new IOException("Too many redirects");
        }

        private String downloadWithSha(String urlStr, File dest, String expectedSha256, String cb, double maxPct) throws Exception {
            emitCb(cb, "progress", 0.0, "Connecting...");
            File parent = dest.getParentFile();
            if (parent != null) parent.mkdirs();
            IOException lastErr = null;
            for (int attempt = 0; attempt < 2; attempt++) {
                if (attempt > 0) {
                    dest.delete();
                    emitCb(cb, "progress", 1.0, "Retrying download...");
                }
                HttpURLConnection conn = null;
                try {
                    conn = openFollowingRedirects(urlStr);
                    long total = conn.getContentLengthLong();
                    if (total > 0 && parent != null) {
                        long avail = new StatFs(parent.getAbsolutePath()).getAvailableBytes();
                        long needed = total * 2L + 32L * 1024L * 1024L;
                        if (avail > 0 && avail < needed) {
                            throw new HttpStatusException(507, "Not enough free storage ("
                                + (avail / (1024L * 1024L)) + " MB free, need "
                                + (needed / (1024L * 1024L)) + " MB)");
                        }
                    }
                    MessageDigest md = MessageDigest.getInstance("SHA-256");
                    byte[] buf = new byte[131072];
                    long got = 0;
                    try (InputStream in = conn.getInputStream();
                         java.io.BufferedOutputStream fos = new java.io.BufferedOutputStream(new FileOutputStream(dest), 131072)) {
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
                                double pct = total > 0 ? Math.min(maxPct, (got * maxPct) / total) : maxPct * 0.5;
                                String msg = total > 0
                                    ? String.format(java.util.Locale.US, "Downloading %.1f / %.1f MB", gotMb, total / (1024.0 * 1024.0))
                                    : String.format(java.util.Locale.US, "Downloading %.1f MB...", gotMb);
                                emitCb(cb, "progress", pct, msg);
                            }
                        }
                    }
                    if (total > 0 && got < total) {
                        throw new IOException("Incomplete download (" + got + "/" + total + ")");
                    }
                    emitCb(cb, "progress", maxPct + 1.0, "Verifying checksum...");
                    String actualSha = hex(md.digest());
                    if (expectedSha256 != null && !expectedSha256.isEmpty() && !actualSha.equalsIgnoreCase(expectedSha256)) {
                        throw new HttpStatusException(422, "SHA-256 mismatch");
                    }
                    return actualSha;
                } catch (HttpStatusException fatal) {
                    throw new IOException(fatal.getMessage(), fatal);
                } catch (IOException transientErr) {
                    lastErr = transientErr;
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }
            throw lastErr != null ? lastErr : new IOException("Download failed");
        }

        @JavascriptInterface
        public void fetchText(String urlStr, String cb) {
            io.execute(() -> {
                try {
                    HttpURLConnection conn = openFollowingRedirects(urlStr);
                    byte[] data;
                    try (InputStream in = conn.getInputStream()) {
                        data = readBytes(in);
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
        public void downloadPack(String id, String urlStr, String expectedSha256, String metaVersion, String cb) {
            packIo.execute(() -> {
                File tmp = null;
                try {
                    tmp = File.createTempFile("download-", ".zip", getCacheDir());
                    String actualSha = downloadWithSha(urlStr, tmp, expectedSha256, cb, 70.0);
                    emitCb(cb, "progress", 71.0, "Queued to unpack...");
                    synchronized (installLock) {
                        emitCb(cb, "progress", 72.0, "Unpacking files...");
                        installPack(tmp, id, actualSha, metaVersion, cb);
                    }
                    emitCb(cb, "done", 100, "ok");
                } catch (Exception e) {
                    emitCb(cb, "error", 0, e.getMessage());
                } finally {
                    if (tmp != null) tmp.delete();
                }
            });
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String urlStr, String expectedSha256, String cb) {
            io.execute(() -> {
                File apk = new File(getCacheDir(), "apk_updates/update.apk");
                try {
                    downloadWithSha(urlStr, apk, expectedSha256, cb, 95.0);
                    emitCb(cb, "progress", 98.0, "Launching installer...");
                    launchApkInstaller(apk, cb);
                } catch (Exception e) {
                    apk.delete();
                    emitCb(cb, "error", 0, e.getMessage());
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
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/octet-stream"});
                pickZipLauncher.launch(intent);
            });
        }
    }

    private static class HttpStatusException extends IOException {
        HttpStatusException(int code) { super("HTTP " + code); }
        HttpStatusException(int code, String msg) { super(msg); }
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
