#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

use include_dir::{include_dir, Dir};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::env;
use std::fs::{self, File};
use std::io::{self, BufReader, BufWriter, Read, Seek, SeekFrom, Write};
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tiny_http::{Header, Method, Request, Response, StatusCode};

static DIST_DIR: Dir<'_> = include_dir!("$CARGO_MANIFEST_DIR/../viewer/dist");
static BRIDGE_JS: &str = include_str!("bridge.js");
static SETUP_HTML: &str = include_str!("setup.html");
static APP_ICON_PNG: &[u8] = include_bytes!("../../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png");

const APP_VERSION_CODE: u32 = 10011;
const MAX_USERDATA_BYTES: usize = 32 * 1024 * 1024;
const MAX_TASK_HISTORY: usize = 64;

#[derive(Clone)]
struct AppDirs {
    data_dir: PathBuf,
    packs_dir: PathBuf,
    userdata_file: PathBuf,
    status_file: PathBuf,
    tmp_dir: PathBuf,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct StatusStore {
    #[serde(default)]
    installed: Vec<i32>,
    #[serde(default)]
    extra_installed: Vec<String>,
    #[serde(default)]
    chapter_hashes: BTreeMap<String, String>,
    #[serde(default)]
    chapter_content_hashes: BTreeMap<String, String>,
    #[serde(default)]
    extra_hashes: BTreeMap<String, String>,
    #[serde(default)]
    extra_content_hashes: BTreeMap<String, String>,
    #[serde(default)]
    patch_version: String,
    #[serde(default)]
    patch_sha: String,
    #[serde(default)]
    bundled_version: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct StatusResponse {
    platform: &'static str,
    is_local_public: bool,
    has_base_ui: bool,
    data_dir: String,
    installed: Vec<i32>,
    extra_installed: Vec<String>,
    chapter_hashes: BTreeMap<String, String>,
    chapter_content_hashes: BTreeMap<String, String>,
    extra_hashes: BTreeMap<String, String>,
    extra_content_hashes: BTreeMap<String, String>,
    patch_version: String,
    patch_sha: String,
    bundled_version: &'static str,
    bundled_patch_sha: &'static str,
    app_version_code: u32,
    app_version_name: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TaskProgress {
    id: u64,
    state: String,
    pct: u8,
    message: String,
    bytes_done: u64,
    bytes_total: u64,
    speed_bps: u64,
    eta_secs: Option<u64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DownloadReq {
    id: String,
    url: String,
    #[serde(default)]
    sha256: String,
    #[serde(default)]
    version: String,
    #[serde(default)]
    bytes: u64,
}

struct AppState {
    dirs: AppDirs,
    local_public: Option<PathBuf>,
    http_agent: ureq::Agent,
    userdata_lock: Mutex<()>,
    status_lock: Mutex<()>,
    tasks: Mutex<HashMap<u64, TaskProgress>>,
    next_task_id: AtomicU64,
    extra_windows: AtomicBool,
}

struct FastResolver {
    cache: Mutex<HashMap<String, (Vec<SocketAddr>, Instant)>>,
}

impl FastResolver {
    fn new() -> Self {
        Self {
            cache: Mutex::new(HashMap::new()),
        }
    }
}

fn order_v4_first(addrs: impl IntoIterator<Item = SocketAddr>) -> Vec<SocketAddr> {
    let mut v4 = Vec::new();
    let mut v6 = Vec::new();
    for a in addrs {
        if a.is_ipv4() {
            v4.push(a);
        } else {
            v6.push(a);
        }
    }
    v4.extend(v6);
    v4
}

impl ureq::Resolver for FastResolver {
    fn resolve(&self, netloc: &str) -> io::Result<Vec<SocketAddr>> {
        {
            let guard = self.cache.lock().unwrap();
            if let Some((addrs, ts)) = guard.get(netloc) {
                if ts.elapsed() < Duration::from_secs(120) && !addrs.is_empty() {
                    return Ok(addrs.clone());
                }
            }
        }
        let ordered = order_v4_first(netloc.to_socket_addrs()?);
        if ordered.len() <= 1 {
            return Ok(ordered);
        }
        // Race candidate IPs concurrently; once the first IP connects, collect fast peers within 350ms
        // without blocking on unreachable CDN edges timing out.
        let candidates: Vec<SocketAddr> = ordered.iter().copied().take(8).collect();
        let (tx, rx) = std::sync::mpsc::channel();
        for addr in &candidates {
            let addr = *addr;
            let tx = tx.clone();
            std::thread::spawn(move || {
                let t0 = Instant::now();
                if let Ok(stream) = TcpStream::connect_timeout(&addr, Duration::from_secs(2)) {
                    let _ = stream.shutdown(std::net::Shutdown::Both);
                    let _ = tx.send((t0.elapsed(), addr));
                }
            });
        }
        drop(tx);
        let mut results: Vec<(Duration, SocketAddr)> = Vec::new();
        if let Ok(first) = rx.recv_timeout(Duration::from_millis(2000)) {
            results.push(first);
            let window = Instant::now();
            while results.len() < candidates.len() {
                let rem = Duration::from_millis(350).saturating_sub(window.elapsed());
                if rem.is_zero() {
                    break;
                }
                match rx.recv_timeout(rem) {
                    Ok(item) => results.push(item),
                    Err(_) => break,
                }
            }
        }
        let final_list = if results.is_empty() {
            ordered
        } else {
            results.sort_by_key(|(rtt, _)| *rtt);
            results.into_iter().map(|(_, addr)| addr).collect()
        };
        self.cache
            .lock()
            .unwrap()
            .insert(netloc.to_string(), (final_list.clone(), Instant::now()));
        Ok(final_list)
    }
}

fn bundled_version() -> &'static str {
    option_env!("REZELOS_VERSION").unwrap_or(env!("CARGO_PKG_VERSION"))
}

struct CliArgs {
    port: Option<u16>,
    headless: bool,
    data_dir: Option<PathBuf>,
}

fn parse_args() -> CliArgs {
    let mut args = env::args().skip(1);
    let mut port = None;
    let mut headless = false;
    let mut data_dir = None;

    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--headless" | "--no-open" => headless = true,
            "--port" => {
                if let Some(v) = args.next() {
                    port = v.parse::<u16>().ok();
                }
            }
            "--data-dir" => {
                if let Some(v) = args.next() {
                    data_dir = Some(PathBuf::from(v));
                }
            }
            _ => {}
        }
    }
    CliArgs { port, headless, data_dir }
}

fn resolve_data_dir(override_dir: Option<PathBuf>) -> io::Result<AppDirs> {
    let data_dir = if let Some(d) = override_dir {
        d
    } else if cfg!(target_os = "windows") {
        env::var_os("APPDATA")
            .or_else(|| env::var_os("LOCALAPPDATA"))
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("."))
            .join("ReZeroLiM-EN")
    } else if cfg!(target_os = "macos") {
        env::var_os("HOME")
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Library")
            .join("Application Support")
            .join("ReZeroLiM-EN")
    } else {
        env::var_os("XDG_DATA_HOME")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                env::var_os("HOME")
                    .map(PathBuf::from)
                    .unwrap_or_else(|| PathBuf::from("."))
                    .join(".local")
                    .join("share")
            })
            .join("rezelos-en")
    };

    let packs_dir = data_dir.join("packs");
    let userdata_dir = data_dir.join("userdata");
    let tmp_dir = data_dir.join("tmp");
    fs::create_dir_all(&packs_dir)?;
    fs::create_dir_all(&userdata_dir)?;
    let _ = fs::remove_dir_all(&tmp_dir);
    fs::create_dir_all(&tmp_dir)?;

    Ok(AppDirs {
        userdata_file: userdata_dir.join("save_state.json"),
        status_file: packs_dir.join(".status.json"),
        packs_dir,
        tmp_dir,
        data_dir,
    })
}

fn is_valid_public_dir(dir: &Path) -> bool {
    dir.join("ui/text.json").is_file() && dir.join("data/scenario").is_dir()
}

fn find_local_public() -> Option<PathBuf> {
    let mut candidates = Vec::new();
    if let Some(appimage) = env::var_os("APPIMAGE") {
        if let Some(dir) = Path::new(&appimage).parent() {
            candidates.push(dir.join("public"));
            candidates.push(dir.join("viewer/public"));
        }
    }
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("public"));
            candidates.push(dir.join("viewer/public"));
            if let Some(p1) = dir.parent() {
                candidates.push(p1.join("viewer/public"));
                if let Some(p2) = p1.parent() {
                    candidates.push(p2.join("viewer/public"));
                    if let Some(p3) = p2.parent() {
                        candidates.push(p3.join("public"));
                        candidates.push(p3.join("viewer/public"));
                    }
                }
            }
        }
    }
    if let Ok(cwd) = env::current_dir() {
        candidates.push(cwd.join("viewer/public"));
        candidates.push(cwd.join("public"));
    }
    candidates.into_iter().find(|p| is_valid_public_dir(p))
}

fn has_base_ui(state: &AppState) -> bool {
    state.local_public.is_some() || state.dirs.packs_dir.join("ui/text.json").is_file()
}

fn parse_chapter_id(s: &str) -> Option<i32> {
    let digits = s.strip_prefix("ch").unwrap_or(s);
    if !digits.is_empty() && digits.bytes().all(|b| b.is_ascii_digit()) {
        digits.parse::<i32>().ok()
    } else {
        None
    }
}

fn pack_matches_expected(exp_id: &str, detected_id: &str) -> bool {
    if exp_id == detected_id {
        return true;
    }
    if let (Some(a), Some(b)) = (parse_chapter_id(exp_id), parse_chapter_id(detected_id)) {
        return a == b;
    }
    false
}

fn is_sha256_hex(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit())
}

fn parse_semver(v: &str) -> Option<(u32, u32, u32)> {
    let clean = v.trim().strip_prefix('v').unwrap_or(v.trim());
    let mut parts = clean.split('.').take(3);
    let a = parts.next()?.parse::<u32>().ok()?;
    let b = parts.next()?.parse::<u32>().ok()?;
    let c = parts.next()?.parse::<u32>().ok()?;
    Some((a, b, c))
}

fn read_status_store(dirs: &AppDirs) -> StatusStore {
    let mut store = fs::read(&dirs.status_file)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<StatusStore>(&bytes).ok())
        .unwrap_or_default();
    store.chapter_content_hashes.retain(|_, v| is_sha256_hex(v));
    store.extra_content_hashes.retain(|_, v| is_sha256_hex(v));
    store
}

fn sync_desktop_upgrade_if_needed(dirs: &AppDirs) {
    let cur_ver = bundled_version();
    let mut store = read_status_store(dirs);
    if store.bundled_version == cur_ver {
        return;
    }
    let cur_t = parse_semver(cur_ver);
    let patch_t = parse_semver(&store.patch_version);
    let patch_is_older = match (cur_t, patch_t) {
        (Some(c), Some(p)) => c > p,
        (Some(_), None) => !store.bundled_version.is_empty(),
        _ => false,
    };
    if patch_is_older {
        let _ = fs::remove_dir_all(dirs.packs_dir.join("dist"));
        let _ = fs::remove_dir_all(dirs.packs_dir.join("public"));
        store.patch_sha.clear();
        store.patch_version.clear();
    }
    store.bundled_version = cur_ver.to_string();
    if let Ok(encoded) = serde_json::to_vec_pretty(&store) {
        let _ = write_atomic_bytes(&dirs.status_file, &encoded);
    }
}

fn write_atomic_bytes(dest: &Path, data: &[u8]) -> io::Result<()> {
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent)?;
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp = dest.with_file_name(format!(
        ".{}.tmp.{}",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("file"),
        nanos
    ));
    {
        let mut f = File::create(&tmp)?;
        f.write_all(data)?;
        f.sync_all()?;
    }
    fs::rename(&tmp, dest)?;
    Ok(())
}

fn parse_chapter_filename(name: &str) -> Option<i32> {
    let rest = name.strip_prefix("ch")?;
    let idx = rest.find("_s")?;
    let digits = &rest[..idx];
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    digits.parse::<i32>().ok()
}

fn refresh_status(state: &AppState) -> StatusResponse {
    let _guard = state.status_lock.lock().unwrap();
    let mut store = read_status_store(&state.dirs);

    let mut chapters: BTreeSet<i32> = store.installed.iter().copied().collect();
    let mut extras: BTreeSet<String> = store.extra_installed.iter().cloned().collect();

    let scenario_dir = state.dirs.packs_dir.join("data/scenario");
    if let Ok(entries) = fs::read_dir(&scenario_dir) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.ends_with(".json") {
                    if let Some(ch) = parse_chapter_filename(name) {
                        chapters.insert(ch);
                    }
                }
            }
        }
    }

    if state.dirs.packs_dir.join("ui/text.json").is_file() {
        extras.insert("base".to_string());
    }
    if state.dirs.packs_dir.join("voice/home").is_dir()
        || state.dirs.packs_dir.join("gallery/thumb").is_dir()
    {
        extras.insert("extras_home".to_string());
    }
    if state.dirs.packs_dir.join("gallery/card").is_dir()
        || state.dirs.packs_dir.join("gallery/memory").is_dir()
    {
        extras.insert("gallery".to_string());
    }

    store.installed = chapters.into_iter().collect();
    store.extra_installed = extras.into_iter().collect();

    let base_ok = has_base_ui(state);
    StatusResponse {
        platform: "desktop",
        is_local_public: state.local_public.is_some(),
        has_base_ui: base_ok,
        data_dir: state.dirs.data_dir.to_string_lossy().into_owned(),
        installed: store.installed,
        extra_installed: store.extra_installed,
        chapter_hashes: store.chapter_hashes,
        chapter_content_hashes: store.chapter_content_hashes,
        extra_hashes: store.extra_hashes,
        extra_content_hashes: store.extra_content_hashes,
        patch_version: store.patch_version,
        patch_sha: store.patch_sha,
        bundled_version: bundled_version(),
        bundled_patch_sha: "",
        app_version_code: APP_VERSION_CODE,
        app_version_name: bundled_version(),
    }
}

fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let h1 = (bytes[i + 1] as char).to_digit(16);
            let h2 = (bytes[i + 2] as char).to_digit(16);
            if let (Some(a), Some(b)) = (h1, h2) {
                out.push(((a << 4) | b) as u8);
                i += 3;
                continue;
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn parse_query_param(url: &str, key: &str) -> Option<String> {
    let (_, query) = url.split_once('?')?;
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return Some(percent_decode(v));
            }
        }
    }
    None
}

fn sanitize_rel_path(raw: &str) -> Option<PathBuf> {
    let trimmed = raw.trim_start_matches('/');
    if trimmed.is_empty() || trimmed.contains('\\') || trimmed.contains('\0') {
        return None;
    }
    let decoded = percent_decode(trimmed);
    let mut clean = PathBuf::new();
    for comp in Path::new(&decoded).components() {
        match comp {
            Component::Normal(p) => clean.push(p),
            Component::CurDir => {}
            _ => return None,
        }
    }
    if clean.as_os_str().is_empty() {
        None
    } else {
        Some(clean)
    }
}

fn guess_mime(path: &Path) -> &'static str {
    let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let lower = name.to_ascii_lowercase();
    if lower.ends_with(".html") || lower.ends_with(".htm") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".js") || lower.ends_with(".mjs") {
        "application/javascript; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".json") {
        "application/json; charset=utf-8"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".ogg") || lower.ends_with(".oga") {
        "audio/ogg"
    } else if lower.ends_with(".mp3") {
        "audio/mpeg"
    } else if lower.ends_with(".wav") {
        "audio/wav"
    } else if lower.ends_with(".webm") {
        "video/webm"
    } else if lower.ends_with(".mp4") {
        "video/mp4"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".woff") {
        "font/woff"
    } else if lower.ends_with(".ttf") {
        "font/ttf"
    } else if lower.ends_with(".otf") {
        "font/otf"
    } else if lower.ends_with(".fnt") || lower.ends_with(".xml") {
        "text/xml; charset=utf-8"
    } else if lower.ends_with(".ico") {
        "image/x-icon"
    } else if lower.ends_with(".wasm") {
        "application/wasm"
    } else {
        "application/octet-stream"
    }
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).unwrap()
}

fn respond_text(req: Request, status: u16, mime: &str, body: Vec<u8>, no_store: bool) {
    let mut resp = Response::from_data(body).with_status_code(StatusCode(status));
    resp.add_header(header("Content-Type", mime));
    if no_store {
        resp.add_header(header("Cache-Control", "no-store"));
    }
    let _ = req.respond(resp);
}

fn respond_json<T: Serialize>(req: Request, status: u16, val: &T) {
    match serde_json::to_vec(val) {
        Ok(bytes) => respond_text(req, status, "application/json; charset=utf-8", bytes, true),
        Err(e) => respond_text(
            req,
            500,
            "text/plain; charset=utf-8",
            e.to_string().into_bytes(),
            true,
        ),
    }
}

fn parse_range(range_hdr: &str, total: u64) -> Option<(u64, u64)> {
    if total == 0 {
        return None;
    }
    let spec = range_hdr.trim().strip_prefix("bytes=")?;
    let first = spec.split(',').next()?.trim();
    let (start_s, end_s) = first.split_once('-')?;
    if start_s.is_empty() {
        let suffix: u64 = end_s.parse().ok()?;
        if suffix == 0 {
            return None;
        }
        let start = total.saturating_sub(suffix);
        return Some((start, total - 1));
    }
    let start: u64 = start_s.parse().ok()?;
    if start >= total {
        return None;
    }
    let end = if end_s.is_empty() {
        total - 1
    } else {
        end_s.parse::<u64>().ok()?.min(total - 1)
    };
    if end < start {
        None
    } else {
        Some((start, end))
    }
}

fn serve_disk_file(req: Request, path: &Path, is_head: bool) {
    let meta = match fs::metadata(path) {
        Ok(m) if m.is_file() => m,
        _ => {
            respond_text(req, 404, "text/plain", b"Not found".to_vec(), false);
            return;
        }
    };
    let total = meta.len();
    let mime = guess_mime(path);
    let range_hdr = req
        .headers()
        .iter()
        .find(|h| h.field.equiv("Range"))
        .map(|h| h.value.as_str().to_string());

    if let Some(rh) = range_hdr {
        if let Some((start, end)) = parse_range(&rh, total) {
            let len = end - start + 1;
            if is_head {
                let resp = Response::empty(StatusCode(206))
                    .with_header(header("Content-Type", mime))
                    .with_header(header("Accept-Ranges", "bytes"))
                    .with_header(header("Content-Range", &format!("bytes {start}-{end}/{total}")))
                    .with_header(header("Content-Length", &len.to_string()));
                let _ = req.respond(resp);
                return;
            }
            let mut f = match File::open(path) {
                Ok(f) => f,
                Err(_) => {
                    respond_text(req, 500, "text/plain", b"Read failed".to_vec(), false);
                    return;
                }
            };
            if f.seek(SeekFrom::Start(start)).is_err() {
                respond_text(req, 500, "text/plain", b"Seek failed".to_vec(), false);
                return;
            }
            let limited = f.take(len);
            let resp = Response::new(
                StatusCode(206),
                vec![
                    header("Content-Type", mime),
                    header("Accept-Ranges", "bytes"),
                    header("Content-Range", &format!("bytes {start}-{end}/{total}")),
                    header("Cache-Control", "no-cache"),
                ],
                limited,
                Some(len as usize),
                None,
            );
            let _ = req.respond(resp);
            return;
        }
        let mut resp = Response::empty(StatusCode(416));
        resp.add_header(header("Content-Range", &format!("bytes */{total}")));
        let _ = req.respond(resp);
        return;
    }

    if is_head {
        let mut resp = Response::empty(StatusCode(200));
        resp.add_header(header("Content-Type", mime));
        resp.add_header(header("Accept-Ranges", "bytes"));
        resp.add_header(header("Content-Length", &total.to_string()));
        let _ = req.respond(resp);
        return;
    }

    match File::open(path) {
        Ok(f) => {
            let mut resp = Response::from_file(f).with_status_code(StatusCode(200));
            resp.add_header(header("Content-Type", mime));
            resp.add_header(header("Accept-Ranges", "bytes"));
            resp.add_header(header("Cache-Control", "no-cache"));
            let _ = req.respond(resp);
        }
        Err(_) => respond_text(req, 500, "text/plain", b"Read failed".to_vec(), false),
    }
}

fn serve_embedded_bytes(req: Request, bytes: &[u8], mime: &str, is_head: bool) {
    let total = bytes.len() as u64;
    let range_hdr = req
        .headers()
        .iter()
        .find(|h| h.field.equiv("Range"))
        .map(|h| h.value.as_str().to_string());

    if let Some(rh) = range_hdr {
        if let Some((start, end)) = parse_range(&rh, total) {
            let slice = bytes[start as usize..=end as usize].to_vec();
            if is_head {
                let resp = Response::empty(StatusCode(206))
                    .with_header(header("Content-Type", mime))
                    .with_header(header("Accept-Ranges", "bytes"))
                    .with_header(header("Content-Range", &format!("bytes {start}-{end}/{total}")))
                    .with_header(header("Content-Length", &slice.len().to_string()));
                let _ = req.respond(resp);
                return;
            }
            let mut resp = Response::from_data(slice).with_status_code(StatusCode(206));
            resp.add_header(header("Content-Type", mime));
            resp.add_header(header("Accept-Ranges", "bytes"));
            resp.add_header(header("Content-Range", &format!("bytes {start}-{end}/{total}")));
            let _ = req.respond(resp);
            return;
        }
    }

    if is_head {
        let mut resp = Response::empty(StatusCode(200));
        resp.add_header(header("Content-Type", mime));
        resp.add_header(header("Accept-Ranges", "bytes"));
        resp.add_header(header("Content-Length", &total.to_string()));
        let _ = req.respond(resp);
        return;
    }

    let mut resp = Response::from_data(bytes.to_vec()).with_status_code(StatusCode(200));
    resp.add_header(header("Content-Type", mime));
    resp.add_header(header("Accept-Ranges", "bytes"));
    let _ = req.respond(resp);
}

fn inject_bridge(html_bytes: &[u8]) -> Vec<u8> {
    let html = String::from_utf8_lossy(html_bytes);
    let tag = "<link rel=\"icon\" type=\"image/png\" href=\"/__app_icon.png\">\n  <script src=\"/__desktop_bridge.js\"></script>";
    let patched = if html.contains("<head>") {
        html.replacen("<head>", &format!("<head>\n  {tag}"), 1)
    } else if html.contains("</head>") {
        html.replacen("</head>", &format!("  {tag}\n</head>"), 1)
    } else {
        format!("{tag}\n{html}")
    };
    patched.into_bytes()
}

fn load_index_html(state: &AppState) -> Option<Vec<u8>> {
    let disk_candidates = [
        state.dirs.packs_dir.join("dist/index.html"),
        state.dirs.packs_dir.join("public/index.html"),
        state.dirs.packs_dir.join("index.html"),
    ];
    for p in disk_candidates {
        if p.is_file() {
            if let Ok(bytes) = fs::read(p) {
                return Some(inject_bridge(&bytes));
            }
        }
    }
    DIST_DIR
        .get_file("index.html")
        .map(|f| inject_bridge(f.contents()))
}

fn resolve_disk_asset(state: &AppState, rel: &Path) -> Option<PathBuf> {
    let mut roots = vec![
        state.dirs.packs_dir.join("dist"),
        state.dirs.packs_dir.join("public"),
        state.dirs.packs_dir.clone(),
    ];
    if let Some(lp) = &state.local_public {
        roots.push(lp.clone());
    }
    for root in roots {
        let candidate = root.join(rel);
        if candidate.is_file() {
            if let (Ok(canon_root), Ok(canon_file)) =
                (fs::canonicalize(&root), fs::canonicalize(&candidate))
            {
                if canon_file.starts_with(&canon_root) {
                    return Some(canon_file);
                }
            }
        }
    }
    None
}

fn format_eta(secs: u64) -> String {
    if secs < 60 {
        format!("{secs}s")
    } else if secs < 3600 {
        format!("{}m {:02}s", secs / 60, secs % 60)
    } else {
        format!("{}h {:02}m", secs / 3600, (secs % 3600) / 60)
    }
}

fn format_dl_msg(done: u64, total: u64, speed_bps: u64, eta: Option<u64>) -> String {
    let mb = |b: u64| b as f64 / 1_048_576.0;
    let size = if total > 0 {
        format!("{:.1} / {:.1} MB", mb(done), mb(total))
    } else {
        format!("{:.1} MB", mb(done))
    };
    if speed_bps == 0 {
        return size;
    }
    let speed = if speed_bps >= 1_048_576 {
        format!("{:.1} MB/s", mb(speed_bps))
    } else {
        format!("{} KB/s", (speed_bps / 1024).max(1))
    };
    match eta {
        Some(e) => format!("{size} · {speed} · ~{} left", format_eta(e)),
        None => format!("{size} · {speed}"),
    }
}

fn set_task_metrics(
    state: &AppState,
    id: u64,
    task_state: &str,
    pct: u8,
    message: impl Into<String>,
    bytes_done: u64,
    bytes_total: u64,
    speed_bps: u64,
    eta_secs: Option<u64>,
) {
    let mut map = state.tasks.lock().unwrap();
    if map.len() > MAX_TASK_HISTORY {
        let mut ids: Vec<u64> = map
            .iter()
            .filter(|(_, v)| v.state == "done" || v.state == "error")
            .map(|(k, _)| *k)
            .collect();
        ids.sort_unstable();
        for old_id in ids.into_iter().take(map.len() / 2) {
            map.remove(&old_id);
        }
    }
    map.insert(
        id,
        TaskProgress {
            id,
            state: task_state.to_string(),
            pct,
            message: message.into(),
            bytes_done,
            bytes_total,
            speed_bps,
            eta_secs,
        },
    );
}

fn set_task(state: &AppState, id: u64, task_state: &str, pct: u8, message: impl Into<String>) {
    set_task_metrics(state, id, task_state, pct, message, 0, 0, 0, None);
}

fn start_task(state: &AppState) -> u64 {
    let id = state.next_task_id.fetch_add(1, Ordering::Relaxed);
    set_task(state, id, "running", 0, "Starting...");
    id
}

fn format_hex_digest(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn sha256_file(path: &Path) -> io::Result<String> {
    let mut f = BufReader::new(File::open(path)?);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = f.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(format_hex_digest(&hasher.finalize()))
}

fn identify_pack(entry_names: &[String]) -> Result<String, String> {
    let mut has_patch_dir = false;
    let mut has_media = false;
    let mut chapter_id: Option<String> = None;
    let mut has_base = false;
    let mut has_home = false;
    let mut has_gallery = false;

    for raw in entry_names {
        let name = raw.trim_start_matches('/');
        if name.starts_with("dist/") || name.starts_with("public/") {
            has_patch_dir = true;
            continue;
        }
        if name.starts_with("data/scenario/") && name.ends_with(".json") {
            let fname = Path::new(name)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("");
            if let Some(ch) = parse_chapter_filename(fname) {
                let id = format!("ch{ch}");
                if let Some(prev) = &chapter_id {
                    if *prev != id {
                        return Err("Mixed chapter packs".to_string());
                    }
                }
                chapter_id = Some(id);
                has_media = true;
            }
        } else if name == "live2d/index.json"
            || name.starts_with("ui/")
            || name.starts_with("fonts/")
        {
            has_base = true;
            has_media = true;
        } else if name.starts_with("voice/home/") || name.starts_with("gallery/thumb/") {
            has_home = true;
            has_media = true;
        } else if name.starts_with("gallery/card/") || name.starts_with("gallery/memory/") {
            has_gallery = true;
            has_media = true;
        } else if !name.is_empty() && !name.ends_with('/') {
            has_media = true;
        }
    }

    if has_patch_dir && has_media {
        return Err("Archive mixes patch and media directories".to_string());
    }
    if has_patch_dir {
        return Ok("patch".to_string());
    }
    if let Some(ch) = chapter_id {
        return Ok(ch);
    }
    if has_base {
        return Ok("base".to_string());
    }
    if has_home {
        return Ok("extras_home".to_string());
    }
    if has_gallery {
        return Ok("gallery".to_string());
    }
    Ok("shared".to_string())
}

fn install_pack_zip(
    state: &AppState,
    task_id: u64,
    zip_path: &Path,
    expected_id: Option<&str>,
    expected_sha: Option<&str>,
    precomputed_sha: Option<&str>,
    version: Option<&str>,
    pct_start: u8,
    pct_end: u8,
) -> Result<String, String> {
    let actual_sha = if let Some(pre) = precomputed_sha {
        if let Some(exp) = expected_sha {
            if !exp.is_empty() && !pre.eq_ignore_ascii_case(exp) {
                return Err(format!("SHA-256 mismatch (got {pre}, expected {exp})"));
            }
        }
        pre.to_string()
    } else {
        set_task(state, task_id, "running", pct_start, "Verifying SHA-256...");
        let sha = sha256_file(zip_path).map_err(|e| format!("SHA-256 read error: {e}"))?;
        if let Some(exp) = expected_sha {
            if !exp.is_empty() && !sha.eq_ignore_ascii_case(exp) {
                return Err(format!("SHA-256 mismatch (got {sha}, expected {exp})"));
            }
        }
        sha
    };

    let file = File::open(zip_path).map_err(|e| format!("Open zip failed: {e}"))?;
    let mut archive = zip::ZipArchive::new(BufReader::with_capacity(131072, file))
        .map_err(|e| format!("Invalid zip archive: {e}"))?;

    let mut names = Vec::with_capacity(archive.len());
    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Read zip entry failed: {e}"))?;
        if !entry.is_dir() {
            names.push(entry.name().to_string());
        }
    }

    let detected_id = identify_pack(&names)?;
    if let Some(exp_id) = expected_id {
        if !exp_id.is_empty() && !pack_matches_expected(exp_id, &detected_id) {
            return Err(format!(
                "Pack type mismatch: expected '{exp_id}', archive is '{detected_id}'"
            ));
        }
    }

    let total = archive.len().max(1);
    let extract_start = Instant::now();
    let mut last_tick = Instant::now();
    let mut entry_hashes: BTreeMap<String, String> = BTreeMap::new();
    let mut seen_dirs: HashSet<PathBuf> = HashSet::new();
    let mut copy_buf = vec![0u8; 65536];
    let span = pct_end.saturating_sub(pct_start.saturating_add(2)).max(1) as usize;
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Read zip entry failed: {e}"))?;
        if entry.is_dir() {
            continue;
        }
        let raw_name = entry.name().to_string();
        let rel = sanitize_rel_path(&raw_name)
            .ok_or_else(|| format!("Unsafe zip path rejected: {raw_name}"))?;

        let target = if detected_id == "patch" {
            let rel_str = rel.to_string_lossy();
            if let Some(stripped) = rel_str.strip_prefix("dist/") {
                state.dirs.packs_dir.join("dist").join(stripped)
            } else if let Some(stripped) = rel_str.strip_prefix("public/") {
                state.dirs.packs_dir.join("public").join(stripped)
            } else {
                state.dirs.packs_dir.join("dist").join(&rel)
            }
        } else {
            state.dirs.packs_dir.join(&rel)
        };

        if let Some(parent) = target.parent() {
            if !seen_dirs.contains(parent) {
                fs::create_dir_all(parent).map_err(|e| format!("Mkdir failed: {e}"))?;
                seen_dirs.insert(parent.to_path_buf());
            }
        }
        let overwrite = target.exists();
        let write_path = if overwrite {
            target.with_file_name(format!(
                ".{}.{task_id}.part",
                target.file_name().and_then(|n| n.to_str()).unwrap_or("entry")
            ))
        } else {
            target.clone()
        };
        let entry_sha = {
            let raw_out = File::create(&write_path).map_err(|e| format!("Create failed: {e}"))?;
            let mut bw = BufWriter::with_capacity(65536, raw_out);
            let mut hasher = Sha256::new();
            loop {
                let n = entry.read(&mut copy_buf).map_err(|e| format!("Extract failed: {e}"))?;
                if n == 0 {
                    break;
                }
                bw.write_all(&copy_buf[..n]).map_err(|e| format!("Extract write failed: {e}"))?;
                hasher.update(&copy_buf[..n]);
            }
            bw.flush().map_err(|e| format!("Extract flush failed: {e}"))?;
            format_hex_digest(&hasher.finalize())
        };
        if overwrite {
            fs::rename(&write_path, &target).map_err(|e| format!("Rename failed: {e}"))?;
        }
        entry_hashes.insert(rel.to_string_lossy().replace('\\', "/"), entry_sha);

        drop(entry);
        if i + 1 == total || last_tick.elapsed() >= Duration::from_millis(160) {
            last_tick = Instant::now();
            let pct = pct_start
                .saturating_add(2)
                .saturating_add((((i + 1) * span) / total) as u8)
                .min(pct_end);
            let elapsed = extract_start.elapsed().as_secs_f64();
            let eta = if elapsed >= 0.4 && i >= 20 {
                let rate = (i + 1) as f64 / elapsed;
                let rem = total.saturating_sub(i + 1) as f64;
                if rate > 0.0 { Some((rem / rate).ceil() as u64) } else { None }
            } else {
                None
            };
            let msg = match eta {
                Some(s) if s > 0 => format!("Extracting {}/{} · ~{} left", i + 1, total, format_eta(s)),
                _ => format!("Extracting {}/{}", i + 1, total),
            };
            set_task_metrics(state, task_id, "running", pct, msg, 0, 0, 0, eta);
        }
    }

    let mut content_hasher = Sha256::new();
    for (p, h) in &entry_hashes {
        content_hasher.update(p.as_bytes());
        content_hasher.update(b"\0");
        content_hasher.update(h.as_bytes());
        content_hasher.update(b"\n");
    }
    let content_sha = format_hex_digest(&content_hasher.finalize());

    {
        let _guard = state.status_lock.lock().unwrap();
        let mut store = read_status_store(&state.dirs);
        if detected_id == "patch" {
            store.patch_sha = actual_sha;
            if let Some(v) = version {
                if !v.is_empty() {
                    store.patch_version = v.to_string();
                }
            }
        } else if let Some(num_str) = detected_id.strip_prefix("ch") {
            if let Ok(ch_num) = num_str.parse::<i32>() {
                if !store.installed.contains(&ch_num) {
                    store.installed.push(ch_num);
                    store.installed.sort_unstable();
                }
                let key = ch_num.to_string();
                store.chapter_hashes.insert(key.clone(), actual_sha);
                store.chapter_content_hashes.insert(key, content_sha);
            }
        } else {
            if !store.extra_installed.contains(&detected_id) {
                store.extra_installed.push(detected_id.clone());
            }
            store.extra_hashes.insert(detected_id.clone(), actual_sha);
            store
                .extra_content_hashes
                .insert(detected_id.clone(), content_sha);
        }
        let encoded = serde_json::to_vec_pretty(&store).map_err(|e| e.to_string())?;
        write_atomic_bytes(&state.dirs.status_file, &encoded).map_err(|e| e.to_string())?;
    }

    let _ = fs::remove_file(zip_path);
    Ok(detected_id)
}

fn validate_https_url(url: &str) -> Result<(), &'static str> {
    if !url.starts_with("https://") {
        return Err("Only HTTPS URLs are permitted");
    }
    Ok(())
}

fn handle_proxy(req: Request, url_param: Option<String>, agent: &ureq::Agent) {
    let url = match url_param {
        Some(u) if !u.is_empty() => u,
        _ => {
            respond_text(req, 400, "text/plain", b"Missing url".to_vec(), true);
            return;
        }
    };
    if let Err(msg) = validate_https_url(&url) {
        respond_text(req, 400, "text/plain", msg.as_bytes().to_vec(), true);
        return;
    }
    let call = agent
        .get(&url)
        .timeout(Duration::from_secs(15))
        .call()
        .or_else(|_| agent.get(&url).timeout(Duration::from_secs(15)).call());
    match call {
        Ok(resp) => {
            let mut body = Vec::new();
            if resp.into_reader().take(8 * 1024 * 1024).read_to_end(&mut body).is_err() {
                respond_text(req, 502, "text/plain", b"Read failed".to_vec(), true);
                return;
            }
            respond_text(req, 200, "text/plain; charset=utf-8", body, true);
        }
        Err(e) => respond_text(
            req,
            502,
            "text/plain",
            format!("Upstream error: {e}").into_bytes(),
            true,
        ),
    }
}

fn parse_total_from_content_range(hdr: &str) -> Option<u64> {
    let (_, total_s) = hdr.trim().rsplit_once('/')?;
    total_s.parse::<u64>().ok().filter(|&n| n > 0)
}

fn download_range_chunked(
    state: &AppState,
    task_id: u64,
    cdn_url: &str,
    total: u64,
    dest: &Path,
) -> Result<(), String> {
    const CHUNK_SIZE: u64 = 4 * 1024 * 1024;
    const WORKERS: usize = 4;

    let file = File::create(dest).map_err(|e| format!("Temp file failed: {e}"))?;
    file.set_len(total).map_err(|e| format!("Pre-allocate failed: {e}"))?;
    drop(file);

    let mut ranges = Vec::new();
    let mut off = 0u64;
    while off < total {
        let end = (off + CHUNK_SIZE - 1).min(total - 1);
        ranges.push((off, end));
        off = end + 1;
    }

    let next_idx = std::sync::atomic::AtomicUsize::new(0);
    let done_bytes = AtomicU64::new(0);
    let err_slot: Mutex<Option<String>> = Mutex::new(None);
    let started = Instant::now();
    let last_tick = Mutex::new(Instant::now());

    std::thread::scope(|s| {
        for _ in 0..WORKERS.min(ranges.len()) {
            s.spawn(|| {
                let mut out = match fs::OpenOptions::new().write(true).open(dest) {
                    Ok(f) => f,
                    Err(e) => {
                        let mut g = err_slot.lock().unwrap();
                        if g.is_none() {
                            *g = Some(format!("Open failed: {e}"));
                        }
                        return;
                    }
                };
                let mut buf = vec![0u8; 65536];
                loop {
                    if err_slot.lock().unwrap().is_some() {
                        break;
                    }
                    let idx = next_idx.fetch_add(1, Ordering::Relaxed);
                    if idx >= ranges.len() {
                        break;
                    }
                    let (start, end) = ranges[idx];
                    let expected_len = end - start + 1;
                    let mut ok_chunk = false;
                    for attempt in 0..2 {
                        let call = state
                            .http_agent
                            .get(cdn_url)
                            .set("Range", &format!("bytes={start}-{end}"))
                            .call();
                        let resp = match call {
                            Ok(r) if r.status() == 206 => r,
                            Ok(r) => {
                                if attempt == 1 {
                                    let mut g = err_slot.lock().unwrap();
                                    if g.is_none() {
                                        *g = Some(format!("Range HTTP {}", r.status()));
                                    }
                                }
                                continue;
                            }
                            Err(e) => {
                                if attempt == 1 {
                                    let mut g = err_slot.lock().unwrap();
                                    if g.is_none() {
                                        *g = Some(format!("Range error: {e}"));
                                    }
                                }
                                continue;
                            }
                        };
                        if out.seek(SeekFrom::Start(start)).is_err() {
                            let mut g = err_slot.lock().unwrap();
                            if g.is_none() {
                                *g = Some("Seek failed".to_string());
                            }
                            return;
                        }
                        let mut reader = resp.into_reader();
                        let mut chunk_got = 0u64;
                        let mut failed = false;
                        loop {
                            match reader.read(&mut buf) {
                                Ok(0) => break,
                                Ok(n) => {
                                    if let Err(e) = out.write_all(&buf[..n]) {
                                        let mut g = err_slot.lock().unwrap();
                                        if g.is_none() {
                                            *g = Some(format!("Write failed: {e}"));
                                        }
                                        return;
                                    }
                                    chunk_got += n as u64;
                                    let total_done = done_bytes.fetch_add(n as u64, Ordering::Relaxed) + n as u64;
                                    if let Ok(mut lt) = last_tick.try_lock() {
                                        if lt.elapsed() >= Duration::from_millis(160) || total_done >= total {
                                            *lt = Instant::now();
                                            let elapsed = started.elapsed().as_secs_f64();
                                            let speed_bps = if elapsed >= 0.25 {
                                                (total_done as f64 / elapsed) as u64
                                            } else {
                                                0
                                            };
                                            let eta = if total > total_done && speed_bps > 0 && elapsed >= 0.6 {
                                                Some(((total - total_done) / speed_bps).max(1))
                                            } else {
                                                None
                                            };
                                            let pct = ((total_done * 70) / total).min(70).max(1) as u8;
                                            let msg = format_dl_msg(total_done, total, speed_bps, eta);
                                            set_task_metrics(state, task_id, "running", pct, msg, total_done, total, speed_bps, eta);
                                        }
                                    }
                                }
                                Err(e) => {
                                    if attempt == 1 {
                                        let mut g = err_slot.lock().unwrap();
                                        if g.is_none() {
                                            *g = Some(format!("Read error: {e}"));
                                        }
                                    }
                                    failed = true;
                                    break;
                                }
                            }
                        }
                        if !failed && chunk_got == expected_len {
                            ok_chunk = true;
                            break;
                        }
                    }
                    if !ok_chunk && err_slot.lock().unwrap().is_none() {
                        *err_slot.lock().unwrap() = Some("Incomplete Range chunk".to_string());
                        break;
                    }
                }
            });
        }
    });

    if let Some(err) = err_slot.into_inner().unwrap() {
        return Err(err);
    }
    Ok(())
}

fn download_single_stream(
    state: &AppState,
    task_id: u64,
    url: &str,
    hint_bytes: u64,
    dest: &Path,
) -> Result<String, String> {
    let resp = state
        .http_agent
        .get(url)
        .call()
        .map_err(|e| format!("Download failed: {e}"))?;
    let total = resp
        .header("Content-Length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0)
        .max(hint_bytes);
    let mut reader = resp.into_reader();
    let out = File::create(dest).map_err(|e| format!("Temp file failed: {e}"))?;
    let mut bw = BufWriter::with_capacity(65536, out);
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 65536];
    let mut done: u64 = 0;
    let started = Instant::now();
    let mut last_tick = Instant::now();
    loop {
        match reader.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                bw.write_all(&buf[..n])
                    .map_err(|e| format!("Write failed: {e}"))?;
                hasher.update(&buf[..n]);
                done += n as u64;
                if last_tick.elapsed() >= Duration::from_millis(160)
                    || (total > 0 && done >= total)
                {
                    last_tick = Instant::now();
                    let elapsed = started.elapsed().as_secs_f64();
                    let speed_bps = if elapsed >= 0.25 {
                        (done as f64 / elapsed) as u64
                    } else {
                        0
                    };
                    let eta = if total > done && speed_bps > 0 && elapsed >= 0.6 {
                        Some(((total - done) / speed_bps).max(1))
                    } else {
                        None
                    };
                    let pct = if total > 0 {
                        ((done * 70) / total).min(70).max(1) as u8
                    } else {
                        10
                    };
                    let msg = format_dl_msg(done, total, speed_bps, eta);
                    set_task_metrics(
                        state, task_id, "running", pct, msg, done, total, speed_bps, eta,
                    );
                }
            }
            Err(e) => return Err(format!("Download error: {e}")),
        }
    }
    bw.flush().map_err(|e| format!("Flush failed: {e}"))?;
    if total > 0 && done < total {
        return Err(format!(
            "Incomplete download ({:.1} / {:.1} MB)",
            done as f64 / 1_048_576.0,
            total as f64 / 1_048_576.0
        ));
    }
    Ok(format_hex_digest(&hasher.finalize()))
}

fn handle_download(mut req: Request, state: Arc<AppState>) {
    let mut body = String::new();
    if req.as_reader().take(64 * 1024).read_to_string(&mut body).is_err() {
        respond_text(req, 400, "text/plain", b"Invalid body".to_vec(), true);
        return;
    }
    let parsed: DownloadReq = match serde_json::from_str(&body) {
        Ok(v) => v,
        Err(e) => {
            respond_text(req, 400, "text/plain", e.to_string().into_bytes(), true);
            return;
        }
    };
    if let Err(msg) = validate_https_url(&parsed.url) {
        respond_text(req, 400, "text/plain", msg.as_bytes().to_vec(), true);
        return;
    }

    let task_id = start_task(&state);
    respond_json(req, 200, &serde_json::json!({ "taskId": task_id }));

    std::thread::spawn(move || {
        const MULTI_RANGE_THRESHOLD: u64 = 16 * 1024 * 1024;
        let tmp_zip = state.dirs.tmp_dir.join(format!("dl-{task_id}.zip"));
        set_task(&state, task_id, "running", 2, format!("Connecting ({})", parsed.id));

        let mut precomputed_sha: Option<String> = None;
        let mut dl_res: Result<(), String>;

        let mut range_target: Option<(String, u64)> = None;
        if parsed.bytes == 0 || parsed.bytes > MULTI_RANGE_THRESHOLD {
            if let Ok(probe) = state
                .http_agent
                .get(&parsed.url)
                .set("Range", "bytes=0-0")
                .call()
            {
                if probe.status() == 206 {
                    if let Some(cr) = probe.header("Content-Range") {
                        if let Some(total) = parse_total_from_content_range(cr) {
                            if total > MULTI_RANGE_THRESHOLD {
                                range_target = Some((probe.get_url().to_string(), total));
                            }
                        }
                    }
                }
            }
        }

        if let Some((cdn_url, total)) = range_target {
            dl_res = download_range_chunked(&state, task_id, &cdn_url, total, &tmp_zip);
            if dl_res.is_err() {
                let _ = fs::remove_file(&tmp_zip);
                match download_single_stream(&state, task_id, &parsed.url, parsed.bytes, &tmp_zip) {
                    Ok(sha) => {
                        precomputed_sha = Some(sha);
                        dl_res = Ok(());
                    }
                    Err(e) => dl_res = Err(e),
                }
            }
        } else {
            match download_single_stream(&state, task_id, &parsed.url, parsed.bytes, &tmp_zip) {
                Ok(sha) => {
                    precomputed_sha = Some(sha);
                    dl_res = Ok(());
                }
                Err(e) => dl_res = Err(e),
            }
        }

        let res = match dl_res {
            Ok(()) => {
                let expected_id = (!parsed.id.is_empty()).then_some(parsed.id.as_str());
                let expected_sha = (!parsed.sha256.is_empty()).then_some(parsed.sha256.as_str());
                let version = (!parsed.version.is_empty()).then_some(parsed.version.as_str());
                install_pack_zip(
                    &state,
                    task_id,
                    &tmp_zip,
                    expected_id,
                    expected_sha,
                    precomputed_sha.as_deref(),
                    version,
                    72,
                    99,
                )
            }
            Err(e) => Err(e),
        };
        let _ = fs::remove_file(&tmp_zip);
        match res {
            Ok(id) => set_task(&state, task_id, "done", 100, id),
            Err(err) => set_task(&state, task_id, "error", 0, err),
        }
    });
}

fn handle_import(mut req: Request, state: Arc<AppState>) {
    let task_id = start_task(&state);
    let tmp_zip = state.dirs.tmp_dir.join(format!("import-{task_id}.zip"));
    {
        let mut out = match File::create(&tmp_zip) {
            Ok(f) => f,
            Err(e) => {
                respond_text(req, 500, "text/plain", e.to_string().into_bytes(), true);
                return;
            }
        };
        if let Err(e) = io::copy(req.as_reader(), &mut out) {
            let _ = fs::remove_file(&tmp_zip);
            respond_text(req, 400, "text/plain", e.to_string().into_bytes(), true);
            return;
        }
    }
    respond_json(req, 200, &serde_json::json!({ "taskId": task_id }));

    std::thread::spawn(move || {
        let res = install_pack_zip(&state, task_id, &tmp_zip, None, None, None, None, 5, 99);
        let _ = fs::remove_file(&tmp_zip);
        match res {
            Ok(id) => set_task(&state, task_id, "done", 100, id),
            Err(err) => set_task(&state, task_id, "error", 0, err),
        }
    });
}

fn handle_request(mut req: Request, state: Arc<AppState>) {
    let method = req.method().clone();
    let full_url = req.url().to_string();
    let path_only = full_url.split('?').next().unwrap_or("/");
    let is_head = method == Method::Head;

    if method == Method::Get && path_only == "/__desktop_bridge.js" {
        respond_text(
            req,
            200,
            "application/javascript; charset=utf-8",
            BRIDGE_JS.as_bytes().to_vec(),
            true,
        );
        return;
    }

    if (method == Method::Get || is_head)
        && (path_only == "/__app_icon.png" || path_only == "/favicon.ico")
    {
        serve_embedded_bytes(req, APP_ICON_PNG, "image/png", is_head);
        return;
    }

    if method == Method::Get && path_only == "/api/native/status" {
        if parse_query_param(&full_url, "reuse").as_deref() == Some("1") {
            state.extra_windows.store(true, Ordering::Relaxed);
        }
        respond_json(req, 200, &refresh_status(&state));
        return;
    }

    if method == Method::Post && path_only == "/api/native/open-data-dir" {
        open_folder(&state.dirs.data_dir);
        respond_json(req, 200, &serde_json::json!({ "ok": true }));
        return;
    }

    if path_only == "/api/native/userdata" {
        if method == Method::Get {
            let _guard = state.userdata_lock.lock().unwrap();
            let data = fs::read(&state.dirs.userdata_file)
                .ok()
                .filter(|b| !b.is_empty())
                .unwrap_or_else(|| b"{}".to_vec());
            respond_text(req, 200, "application/json; charset=utf-8", data, true);
            return;
        }
        if method == Method::Post {
            let mut body = Vec::new();
            if req
                .as_reader()
                .take(MAX_USERDATA_BYTES as u64)
                .read_to_end(&mut body)
                .is_err()
            {
                respond_text(req, 400, "text/plain", b"Read failed".to_vec(), true);
                return;
            }
            if serde_json::from_slice::<serde_json::Value>(&body).is_err() {
                respond_text(req, 400, "text/plain", b"Invalid JSON".to_vec(), true);
                return;
            }
            let _guard = state.userdata_lock.lock().unwrap();
            match write_atomic_bytes(&state.dirs.userdata_file, &body) {
                Ok(_) => respond_json(req, 200, &serde_json::json!({ "ok": true })),
                Err(e) => respond_text(req, 500, "text/plain", e.to_string().into_bytes(), true),
            }
            return;
        }
    }

    if method == Method::Get && path_only == "/api/native/proxy" {
        handle_proxy(req, parse_query_param(&full_url, "url"), &state.http_agent);
        return;
    }
    if method == Method::Post && path_only == "/api/native/download" {
        handle_download(req, state);
        return;
    }
    if method == Method::Post && path_only == "/api/native/import" {
        handle_import(req, state);
        return;
    }
    if method == Method::Get && path_only == "/api/native/task" {
        let tid = parse_query_param(&full_url, "id")
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(0);
        let task = state.tasks.lock().unwrap().get(&tid).cloned();
        match task {
            Some(t) => respond_json(req, 200, &t),
            None => respond_text(req, 404, "text/plain", b"Unknown task".to_vec(), true),
        }
        return;
    }

    if method != Method::Get && !is_head {
        respond_text(req, 405, "text/plain", b"Method Not Allowed".to_vec(), false);
        return;
    }

    if path_only == "/setup" || path_only == "/setup.html" {
        respond_text(
            req,
            200,
            "text/html; charset=utf-8",
            SETUP_HTML.as_bytes().to_vec(),
            true,
        );
        return;
    }

    if path_only == "/" || path_only == "/index.html" {
        let force_viewer = parse_query_param(&full_url, "viewer").as_deref() == Some("1");
        if !force_viewer && !has_base_ui(&state) {
            respond_text(
                req,
                200,
                "text/html; charset=utf-8",
                SETUP_HTML.as_bytes().to_vec(),
                true,
            );
            return;
        }
        match load_index_html(&state) {
            Some(bytes) => respond_text(req, 200, "text/html; charset=utf-8", bytes, true),
            None => respond_text(req, 404, "text/plain", b"index.html missing".to_vec(), true),
        }
        return;
    }

    let rel = match sanitize_rel_path(path_only) {
        Some(p) => p,
        None => {
            respond_text(req, 403, "text/plain", b"Forbidden".to_vec(), false);
            return;
        }
    };

    if let Some(disk_path) = resolve_disk_asset(&state, &rel) {
        serve_disk_file(req, &disk_path, is_head);
        return;
    }

    if let Some(embedded) = DIST_DIR.get_file(&rel) {
        let mime = guess_mime(&rel);
        serve_embedded_bytes(req, embedded.contents(), mime, is_head);
        return;
    }

    respond_text(req, 404, "text/plain", b"Not found".to_vec(), false);
}

#[cfg(all(unix, not(target_os = "macos")))]
fn ensure_linux_desktop_icon() {
    let base = env::var_os("XDG_DATA_HOME")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| {
            env::var_os("HOME")
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from("."))
                .join(".local")
                .join("share")
        });
    let icon_path = base.join("icons/hicolor/256x256/apps/rezelos-en.png");
    if !icon_path.exists() {
        let _ = write_atomic_bytes(&icon_path, APP_ICON_PNG);
    }
    let desktop_path = base.join("applications/rezelos-en.desktop");
    let desktop_entry = format!(
        "[Desktop Entry]\nType=Application\nName=Re:ZERO LiM English\nIcon={}\nStartupWMClass=rezelos-en\nNoDisplay=true\n",
        icon_path.display()
    );
    let _ = write_atomic_bytes(&desktop_path, desktop_entry.as_bytes());
}

#[cfg(all(unix, not(target_os = "macos")))]
fn is_snap_browser(bin: &str) -> bool {
    if let Some(paths) = env::var_os("PATH") {
        for dir in env::split_paths(&paths) {
            let full = dir.join(bin);
            if full.is_file() {
                if full.to_string_lossy().contains("/snap/") {
                    return true;
                }
                if let Ok(canon) = fs::canonicalize(&full) {
                    if canon.to_string_lossy().contains("/snap/") {
                        return true;
                    }
                }
                return false;
            }
        }
    }
    false
}

#[cfg(target_os = "macos")]
fn macos_app_exists(app: &str) -> bool {
    if Path::new(&format!("/Applications/{app}.app")).exists() {
        return true;
    }
    if let Some(home) = env::var_os("HOME") {
        if PathBuf::from(home).join(format!("Applications/{app}.app")).exists() {
            return true;
        }
    }
    false
}

fn spawn_browser_app(url: &str, data_dir: &Path) -> Option<std::process::Child> {
    let app_flag = format!("--app={url}");
    let profile_dir = data_dir.join("browser-profile");
    let profile_flag = format!("--user-data-dir={}", profile_dir.display());

    #[cfg(target_os = "windows")]
    {
        let local_chrome = env::var_os("LOCALAPPDATA")
            .map(|p| PathBuf::from(p).join(r"Google\Chrome\Application\chrome.exe"));
        let mut candidates: Vec<PathBuf> = vec![
            PathBuf::from(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
            PathBuf::from(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
            PathBuf::from(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
            PathBuf::from(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
            PathBuf::from(r"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"),
        ];
        if let Some(lc) = local_chrome {
            candidates.push(lc);
        }
        for bin in candidates {
            if bin.is_file() {
                if let Ok(child) = Command::new(&bin)
                    .args([&app_flag, &profile_flag])
                    .spawn()
                {
                    return Some(child);
                }
            }
        }
        let _ = Command::new("cmd").args(["/c", "start", "", url]).spawn();
        None
    }

    #[cfg(target_os = "macos")]
    {
        let apps = ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"];
        for app in apps {
            if macos_app_exists(app) {
                if let Ok(child) = Command::new("open")
                    .args(["-na", app, "-W", "--args", &app_flag, &profile_flag])
                    .spawn()
                {
                    return Some(child);
                }
            }
        }
        let _ = Command::new("open").arg(url).spawn();
        None
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        ensure_linux_desktop_icon();
        let class_flag = "--class=rezelos-en";
        let bins = [
            "google-chrome",
            "chromium",
            "chromium-browser",
            "microsoft-edge",
            "brave-browser",
        ];
        for bin in bins {
            let mut cmd = Command::new(bin);
            cmd.arg(&app_flag).arg(class_flag);
            if !is_snap_browser(bin) {
                cmd.arg(&profile_flag);
            }
            if let Ok(child) = cmd.spawn() {
                return Some(child);
            }
        }
        let _ = Command::new("xdg-open").arg(url).spawn();
        None
    }
}

fn open_folder(path: &Path) {
    #[cfg(target_os = "windows")]
    let _ = Command::new("explorer").arg(path).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(path).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let _ = Command::new("xdg-open").arg(path).spawn();
}

fn try_reuse_running_server(port: u16, headless: bool, data_dir: &Path) -> bool {
    let url = format!("http://127.0.0.1:{port}/api/native/status?reuse={}", if headless { 0 } else { 1 });
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_millis(250))
        .timeout_read(Duration::from_millis(500))
        .build();
    let ok = agent
        .get(&url)
        .call()
        .ok()
        .and_then(|r| r.into_string().ok())
        .is_some_and(|body| body.contains("\"platform\":\"desktop\""));
    if !ok {
        return false;
    }
    if !headless {
        let app_url = format!("http://127.0.0.1:{port}/");
        spawn_browser_app(&app_url, data_dir);
    }
    true
}

fn main() {
    let args = parse_args();
    let dirs = match resolve_data_dir(args.data_dir) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("Failed to initialize app data directory: {e}");
            std::process::exit(1);
        }
    };
    sync_desktop_upgrade_if_needed(&dirs);
    if try_reuse_running_server(args.port.unwrap_or(5180), args.headless, &dirs.data_dir) {
        return;
    }
    let local_public = find_local_public();

    let server = match args.port {
        Some(p) => tiny_http::Server::http(("127.0.0.1", p)),
        None => tiny_http::Server::http(("127.0.0.1", 5180))
            .or_else(|_| tiny_http::Server::http(("127.0.0.1", 0))),
    }
    .unwrap_or_else(|e| {
        eprintln!("Failed to start HTTP server: {e}");
        std::process::exit(1);
    });

    let addr = server
        .server_addr()
        .to_ip()
        .expect("bound TCP socket address");
    let url = format!("http://127.0.0.1:{}/", addr.port());

    println!("Re:ZERO Lost in Memories — English Edition (Desktop)");
    println!("Serving at: {url}");
    println!("Data dir:   {}", dirs.data_dir.display());
    if let Some(lp) = &local_public {
        println!("Assets:     {} (local dump)", lp.display());
    } else {
        println!("Assets:     {} (Option B packs)", dirs.packs_dir.display());
    }

    let http_agent = ureq::AgentBuilder::new()
        .resolver(FastResolver::new())
        .timeout_connect(Duration::from_secs(3))
        .timeout_read(Duration::from_secs(60))
        .user_agent("ReZeroLiM-Desktop/1.0")
        .build();

    let state = Arc::new(AppState {
        dirs,
        local_public,
        http_agent,
        userdata_lock: Mutex::new(()),
        status_lock: Mutex::new(()),
        tasks: Mutex::new(HashMap::new()),
        next_task_id: AtomicU64::new(1),
        extra_windows: AtomicBool::new(false),
    });

    if !args.headless {
        let launch_url = url.clone();
        let launch_data_dir = state.dirs.data_dir.clone();
        let watch_state = Arc::clone(&state);
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(120));
            let started = Instant::now();
            if let Some(mut child) = spawn_browser_app(&launch_url, &launch_data_dir) {
                if let Ok(status) = child.wait() {
                    // Only auto-exit if this process owned the sole window (>=3s lifetime, no reused second window).
                    if status.success()
                        && started.elapsed() >= Duration::from_secs(3)
                        && !watch_state.extra_windows.load(Ordering::Relaxed)
                    {
                        loop {
                            let busy = watch_state
                                .tasks
                                .lock()
                                .unwrap()
                                .values()
                                .any(|t| t.state == "running");
                            if !busy {
                                break;
                            }
                            std::thread::sleep(Duration::from_millis(500));
                        }
                        std::thread::sleep(Duration::from_millis(400));
                        let _g1 = watch_state.userdata_lock.lock().unwrap();
                        let _g2 = watch_state.status_lock.lock().unwrap();
                        std::process::exit(0);
                    }
                }
            }
        });
    }

    for request in server.incoming_requests() {
        let st = Arc::clone(&state);
        std::thread::spawn(move || handle_request(request, st));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_range() {
        assert_eq!(parse_range("bytes=0-9", 100), Some((0, 9)));
        assert_eq!(parse_range("bytes=50-", 100), Some((50, 99)));
        assert_eq!(parse_range("bytes=-10", 100), Some((90, 99)));
        assert_eq!(parse_range("bytes=100-110", 100), None);
        assert_eq!(parse_range("bytes=10-5", 100), None);
    }

    #[test]
    fn test_sanitize_rel_path() {
        assert_eq!(
            sanitize_rel_path("/data/scenario/ch001_s1.json"),
            Some(PathBuf::from("data/scenario/ch001_s1.json"))
        );
        assert_eq!(sanitize_rel_path("/../etc/passwd"), None);
        assert_eq!(sanitize_rel_path("/data/%2e%2e/secret"), None);
        assert_eq!(sanitize_rel_path("/a\\b"), None);
    }

    #[test]
    fn test_identify_pack() {
        assert_eq!(
            identify_pack(&["dist/assets/index.js".into()]),
            Ok("patch".into())
        );
        assert_eq!(
            identify_pack(&["data/scenario/ch005_s5101.json".into()]),
            Ok("ch5".into())
        );
        assert_eq!(
            identify_pack(&["ui/text.json".into()]),
            Ok("base".into())
        );
        assert_eq!(
            identify_pack(&["bgm/001.ogg".into()]),
            Ok("shared".into())
        );
        assert!(identify_pack(&["dist/index.js".into(), "bgm/001.ogg".into()]).is_err());
        assert!(pack_matches_expected("5", "ch5"));
        assert!(pack_matches_expected("ch005", "ch5"));
        assert!(pack_matches_expected("ch000", "ch0"));
        assert!(pack_matches_expected("ch920", "ch920"));
        assert!(!pack_matches_expected("ch001", "ch10"));
        assert!(!pack_matches_expected("5", "base"));
        assert_eq!(format_eta(45), "45s");
        assert_eq!(format_eta(85), "1m 25s");
        assert!(format_dl_msg(5_242_880, 10_485_760, 2_097_152, Some(3)).contains("~3s left"));
        assert_eq!(parse_total_from_content_range("bytes 0-0/23822485"), Some(23822485));
        assert_eq!(parse_total_from_content_range("bytes */0"), None);
    }
}
