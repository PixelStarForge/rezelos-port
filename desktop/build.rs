use std::env;

#[cfg_attr(not(windows), allow(dead_code))]
fn build_png_ico(png: &[u8]) -> Vec<u8> {
    let mut ico = Vec::with_capacity(22 + png.len());
    ico.extend_from_slice(&[0, 0, 1, 0, 1, 0]);
    ico.extend_from_slice(&[0, 0, 0, 0, 1, 0, 32, 0]);
    ico.extend_from_slice(&(png.len() as u32).to_le_bytes());
    ico.extend_from_slice(&22u32.to_le_bytes());
    ico.extend_from_slice(png);
    ico
}

fn main() {
    println!("cargo:rerun-if-changed=../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png");
    println!("cargo:rerun-if-env-changed=REZELOS_VERSION");
    if let Ok(ver) = env::var("REZELOS_VERSION") {
        let trimmed = ver.trim().trim_start_matches('v');
        if !trimmed.is_empty() {
            println!("cargo:rustc-env=REZELOS_VERSION={trimmed}");
        }
    }
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    #[cfg(windows)]
    {
        use std::fs;
        use std::path::PathBuf;
        let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR"));
        let ico_path = out_dir.join("app.ico");
        let png = fs::read("../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png")
            .expect("read launcher icon PNG");
        fs::write(&ico_path, build_png_ico(&png)).expect("write app.ico");

        let mut res = winresource::WindowsResource::new();
        res.set_icon(ico_path.to_str().expect("utf8 ico path"));
        res.set("ProductName", "Re:ZERO Lost in Memories - English Edition");
        res.set("FileDescription", "Re:ZERO Lost in Memories Desktop Launcher");
        res.compile().expect("compile Windows resource");
    }
}
